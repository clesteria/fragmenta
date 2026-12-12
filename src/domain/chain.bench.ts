import { describe, test } from 'vitest'
import { BENCHMARK_SCALES, createBenchmarkDataset } from '../bench/fixtures'
import { buildNoteChains, splitAndSortNoteChains } from './chain'

const datasets = BENCHMARK_SCALES.map((scale) => ({
  scale,
  dataset: createBenchmarkDataset(scale),
}))

describe('chain', () => {
  test('buildNoteChains', async ({ bench }) => {
    await bench.compare(
      ...datasets.map(({ scale, dataset }) =>
        bench(`${scale} notes`, () => {
          buildNoteChains(dataset.notes)
        }),
      ),
    )
  })

  test('splitAndSortNoteChains (bundled)', async ({ bench }) => {
    await bench.compare(
      ...datasets.map(({ scale, dataset }) =>
        bench(`${scale} notes`, () => {
          splitAndSortNoteChains(dataset.notes, {
            pinnedSortBy: 'updated_at_desc',
            normalSortBy: 'updated_at_desc',
            bundleChains: true,
          })
        }),
      ),
    )
  })
})
