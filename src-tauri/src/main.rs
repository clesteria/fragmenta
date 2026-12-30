// Windows リリースビルドでコンソールウィンドウを表示しない
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    fragmenta_lib::run()
}
