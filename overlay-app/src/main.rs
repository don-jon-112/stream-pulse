#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{
    menu::{Menu, MenuItem},
    tray::TrayIconBuilder,
    webview::NewWindowResponse,
    AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder,
};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

const HUD_URL: &str = "https://joo-nathan.my.id/in-game-overlay";

#[derive(Default)]
struct Locked(AtomicBool);

// Terkunci = klik tembus ke game di belakang overlay
fn apply_lock(app: &AppHandle, locked: bool) {
    app.state::<Locked>().0.store(locked, Ordering::SeqCst);
    if let Some(win) = app.get_webview_window("hud") {
        let _ = win.set_ignore_cursor_events(locked);
        if !locked {
            let _ = win.set_focus();
        }
    }
}

fn flip_lock(app: &AppHandle) {
    let locked = !app.state::<Locked>().0.load(Ordering::SeqCst);
    apply_lock(app, locked);
    let _ = app.emit("overlay-toggle-lock", locked);
}

fn flip_visibility(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("hud") {
        if win.is_visible().unwrap_or(true) {
            let _ = win.hide();
        } else {
            let _ = win.show();
        }
    }
}

#[tauri::command]
fn set_lock(app: AppHandle, state: State<Locked>, locked: bool) {
    // Halaman memanggil balik setelah menerima event: abaikan kalau tidak berubah
    if state.0.load(Ordering::SeqCst) != locked {
        apply_lock(&app, locked);
    }
}

#[tauri::command]
fn toggle_lock(app: AppHandle) {
    flip_lock(&app);
}

#[tauri::command]
fn close_app(app: AppHandle) {
    app.exit(0);
}

#[tauri::command]
fn minimize(app: AppHandle) {
    if let Some(win) = app.get_webview_window("hud") {
        let _ = win.minimize();
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(win) = app.get_webview_window("hud") {
                let _ = win.unminimize();
                let _ = win.show();
                let _ = win.set_focus();
            }
        }))
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(Locked::default())
        .invoke_handler(tauri::generate_handler![set_lock, toggle_lock, close_app, minimize])
        .setup(|app| {
            WebviewWindowBuilder::new(app, "hud", WebviewUrl::External(HUD_URL.parse()?))
                .title("StreamPulse - In-Game HUD Overlay")
                .inner_size(380.0, 520.0)
                .min_inner_size(240.0, 280.0)
                .position(40.0, 80.0)
                .decorations(false)
                .transparent(true)
                .shadow(false)
                .always_on_top(true)
                .initialization_script(include_str!("bridge.js"))
                // Tauri memblokir jendela baru; login Twitch/YouTube butuh popup
                .on_new_window(|url, _| match url.host_str() {
                    Some("joo-nathan.my.id" | "id.twitch.tv" | "accounts.google.com") => NewWindowResponse::Allow,
                    _ => NewWindowResponse::Deny,
                })
                .build()?;

            // Tombol yang dipakai aplikasi lain dilewati, tidak membuat aplikasi gagal jalan
            for keys in ["F8", "Ctrl+Shift+X", "Ctrl+Shift+Z", "F9", "Ctrl+Shift+H"] {
                let hide = keys == "F9" || keys == "Ctrl+Shift+H";
                let _ = app.global_shortcut().on_shortcut(keys, move |app, _, event| {
                    if event.state == ShortcutState::Pressed {
                        if hide { flip_visibility(app) } else { flip_lock(app) }
                    }
                });
            }

            let menu = Menu::with_items(app, &[
                &MenuItem::with_id(app, "lock", "Kunci / buka kunci (F8)", true, None::<&str>)?,
                &MenuItem::with_id(app, "hide", "Sembunyikan / tampilkan (F9)", true, None::<&str>)?,
                &MenuItem::with_id(app, "quit", "Keluar", true, None::<&str>)?,
            ])?;
            TrayIconBuilder::new()
                .icon(app.default_window_icon().cloned().ok_or("ikon tidak ada")?)
                .tooltip("StreamPulse Overlay")
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "lock" => flip_lock(app),
                    "hide" => flip_visibility(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .build(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("StreamPulse Overlay gagal dijalankan");
}
