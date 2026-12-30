fn main() {
    // Perintah ini harus didaftarkan agar boleh dipanggil halaman dari VPS
    let manifest = tauri_build::AppManifest::new().commands(&["set_lock", "toggle_lock", "close_app", "minimize"]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(manifest)).expect("tauri build gagal");
}
