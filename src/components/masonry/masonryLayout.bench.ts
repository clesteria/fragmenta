import { describe, test } from 'vitest'
import { BENCHMARK_SCALES, createBenchmarkDataset } from '../../bench/fixtures'
import { buildNoteChains } from '../../domain/chain'
import { distributeChainsToColumns } from './masonryLayout'

const datasets = BENCHMARK_SCALES.map((scale) => {
  const dataset = createBenchmarkDataset(scale)
  return {
    scale,
    chains: buildNoteChains(dataset.notes),
    measuredHeights: dataset.measuredHeights,
  }
})

describe('masonryLayout', () => {
  test('distributeChainsToColumns (4 columns)', async ({ bench }) => {
    await bench.compare(
      ...datasets.map(({ scale, chains, measuredHeights }) =>
        bench(`${scale} notes (${chains.length} chains)`, () => {
          distributeChainsToColumns(chains, 4, measuredHeights)
        }),
      ),
    )
  })
})
