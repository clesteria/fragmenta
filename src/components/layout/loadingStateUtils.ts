/**
 * 一覧のローディングスケルトンを表示すべきかを判定する
 * キャッシュが0件かつリモート同期・ワークスペース取得中の場合も空状態チラつきを防ぐため表示する
 */
export function shouldShowNotesLoading(
  isLoading: boolean,
  isSyncing: boolean,
  isLoadingWorkspaces: boolean,
  noteCount: number,
): boolean {
  return isLoading || ((isSyncing || isLoadingWorkspaces) && noteCount === 0)
}
