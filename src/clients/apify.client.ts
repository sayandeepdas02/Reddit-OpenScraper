import { ApifyClient } from 'apify-client';
import { config, isApifyConfigured } from '../config/config';
import { logger } from '../utils/logger';
import { scheduleApify } from '../utils/rate-limiter';
import { ERROR_MESSAGES } from '../constants/reddit.constants';
import {
  ApifyRunOptions,
  ApifyRunResult,
} from '../types/apify.types';

// ---------------------------------------------------------------------------
// Apify SDK client
// ---------------------------------------------------------------------------

let _client: ApifyClient | null = null;

function getApifyClient(): ApifyClient {
  if (!isApifyConfigured()) {
    throw new Error(ERROR_MESSAGES.APIFY_TOKEN_MISSING);
  }

  if (!_client) {
    _client = new ApifyClient({ token: config.apify.token });
    logger.info('Apify client initialized');
  }

  return _client;
}

// ---------------------------------------------------------------------------
// Run actor and wait for results
// ---------------------------------------------------------------------------

/**
 * Runs an Apify actor synchronously (waits for completion) and returns
 * all items from the default dataset.
 */
export async function runApifyActor<TOutput = unknown>(
  options: ApifyRunOptions,
): Promise<ApifyRunResult<TOutput>> {
  const client = getApifyClient();

  logger.info(`Starting Apify actor: ${options.actorId}`, {
    actorId: options.actorId,
    memoryMbytes: options.memoryMbytes ?? 1024,
  });

  const startedAt = new Date().toISOString();

  const run = await scheduleApify(async () => {
    return await client.actor(options.actorId).call(options.input, {
      memory: options.memoryMbytes ?? 1024,
      timeout: options.timeoutSecs,
      build: options.build ?? 'latest',
    });
  });

  logger.info(`Apify actor finished: ${options.actorId}`, {
    runId: run.id,
    status: run.status,
  });

  if (run.status !== 'SUCCEEDED') {
    throw new Error(
      `Apify actor ${options.actorId} finished with status: ${run.status}`,
    );
  }

  // Fetch items from the default dataset
  const { items } = await client
    .dataset(run.defaultDatasetId)
    .listItems({ clean: true });

  logger.info(`Retrieved ${items.length} items from Apify dataset`, {
    datasetId: run.defaultDatasetId,
  });

  return {
    runId: run.id,
    actorId: run.actId,
    status: run.status as ApifyRunResult['status'],
    startedAt,
    finishedAt: new Date().toISOString(),
    items: items as TOutput[],
    itemCount: items.length,
    usage: {
      computeUnits: run.usage?.ACTOR_COMPUTE_UNITS ?? 0,
      datasetReads: run.usage?.DATASET_READS ?? 0,
      datasetWrites: run.usage?.DATASET_WRITES ?? 0,
      kvStoreReads: run.usage?.KEY_VALUE_STORE_READS ?? 0,
      kvStoreWrites: run.usage?.KEY_VALUE_STORE_WRITES ?? 0,
      requestQueueReads: run.usage?.REQUEST_QUEUE_READS ?? 0,
      requestQueueWrites: run.usage?.REQUEST_QUEUE_WRITES ?? 0,
    },
  };
}

// ---------------------------------------------------------------------------
// List available Reddit actors (for discovery)
// ---------------------------------------------------------------------------
export async function listApifyActorDatasets(runId: string) {
  const client = getApifyClient();
  return client.run(runId).dataset().listItems();
}
