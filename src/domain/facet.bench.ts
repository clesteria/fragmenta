import { describe, test } from 'vitest'
import { BENCHMARK_SCALES, createBenchmarkDataset } from '../bench/fixtures'
import { extractTagFacets, filterNotes } from './facet'

const datasets = BENCHMARK_SCALES.map((scale) => ({
  scale,
  dataset: createBenchmarkDataset(scale),
}))

describe('facet', () => {
  test('filterNotes (tag + exclude + search)', async ({ bench }) => {
    await bench.compare(
      ...datasets.map(({ scale, dataset }) => {
        const selectedTagIds = [dataset.tags[0].id]
        const excludedTagIds = [dataset.tags[10].id]
        return bench(`${scale} notes`, () => {
          filterNotes(dataset.notes, {
            selectedTagIds,
            excludedTagIds,
            untaggedOnly: false,
            searchQuery: 'design',
            selectedColors: ['blue', 'green', 'default'],
          })
        })
      }),
    )
  })

  test('extractTagFacets (full dataset)', async ({ bench }) => {
    await bench.compare(
      ...datasets.map(({ scale, dataset }) => {
        const selectedTagIds = [dataset.tags[0].id]
        const excludedTagIds = [dataset.tags[10].id]
        return bench(`${scale} notes`, () => {
          extractTagFacets(
            dataset.notes,
            selectedTagIds,
            dataset.tagConfigs,
            excludedTagIds,
          )
        })
      }),
    )
  })
})
