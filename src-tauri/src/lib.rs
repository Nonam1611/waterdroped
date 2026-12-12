#[cfg(desktop)]
use tauri::{
    menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder},
    Emitter, LogicalSize, Manager, Size, WindowEvent,
};

#[cfg(desktop)]
fn build_app_menu(app: &tauri::AppHandle) -> tauri::Result<tauri::menu::Menu<tauri::Wry>> {
    let open_bg = MenuItemBuilder::with_id("menu-open-bg", "Mở hình nền / video...")
        .accelerator("CmdOrCtrl+O")
        .build(app)?;
    let save_preset = MenuItemBuilder::with_id("menu-save-preset", "Lưu cấu hình (.json)...")
        .accelerator("CmdOrCtrl+S")
        .build(app)?;
    let load_preset = MenuItemBuilder::with_id("menu-load-preset", "Nạp cấu hình (.json)...")
        .accelerator("CmdOrCtrl+Shift+O")
        .build(app)?;
    let export_gif = MenuItemBuilder::with_id("menu-export-gif", "Xuất ảnh động GIF (5s)")
        .accelerator("CmdOrCtrl+E")
        .build(app)?;

    let file_menu = SubmenuBuilder::new(app, "Tệp")
        .item(&open_bg)
        .separator()
        .item(&save_preset)
        .item(&load_preset)
        .separator()
        .item(&export_gif)
        .separator()
        .item(&PredefinedMenuItem::quit(app, Some("Thoát Stillwater"))?)
        .build()?;

    let toggle_ui = MenuItemBuilder::with_id("menu-toggle-ui", "Ẩn / Hiện giao diện")
        .accelerator("CmdOrCtrl+H")
        .build(app)?;
    let fullscreen = MenuItemBuilder::with_id("menu-fullscreen", "Toàn màn hình")
        .accelerator("F11")
        .build(app)?;
    let reset_window = MenuItemBuilder::with_id("menu-reset-window", "Khôi phục kích thước cửa sổ")
        .build(app)?;

    let view_menu = SubmenuBuilder::new(app, "Hiển thị")
        .item(&toggle_ui)
        .item(&fullscreen)
        .item(&reset_window)
        .build()?;

    let clear_ripples = MenuItemBuilder::with_id("menu-clear-ripples", "Làm phẳng mặt nước")
        .accelerator("CmdOrCtrl+R")
        .build(app)?;
    let toggle_rain = MenuItemBuilder::with_id("menu-toggle-rain", "Bật / Tắt mưa")
        .build(app)?;
    let toggle_sound = MenuItemBuilder::with_id("menu-toggle-sound", "Bật / Tắt âm thanh")
        .accelerator("CmdOrCtrl+M")
        .build(app)?;

    let sim_menu = SubmenuBuilder::new(app, "Mô phỏng")
        .item(&clear_ripples)
        .item(&toggle_rain)
        .item(&toggle_sound)
        .build()?;

    let diagnostics = MenuItemBuilder::with_id("menu-diagnostics", "Kiểm tra WebGL & Đồ họa")
        .build(app)?;
    let check_updates = MenuItemBuilder::with_id("menu-check-updates", "Kiểm tra cập nhật...")
        .build(app)?;

    let help_menu = SubmenuBuilder::new(app, "Trợ giúp")
        .item(&diagnostics)
        .separator()
        .item(&check_updates)
        .build()?;

    MenuBuilder::new(app)
        .item(&file_menu)
        .item(&view_menu)
        .item(&sim_menu)
        .item(&help_menu)
        .build()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[allow(unused_mut)]
    let mut builder = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .setup(|_app| {
            #[cfg(desktop)]
            {
                _app.handle()
                    .plugin(tauri_plugin_updater::Builder::new().build())?;

                let menu = build_app_menu(_app.handle())?;
                _app.set_menu(menu)?;
            }

            Ok(())
        });

    #[cfg(desktop)]
    {
        builder = builder
            .on_menu_event(|app, event| {
                let id = event.id().as_ref();
                match id {
                    "menu-fullscreen" => {
                        if let Some(win) = app.get_webview_window("main") {
                            if let Ok(is_fs) = win.is_fullscreen() {
                                let _ = win.set_fullscreen(!is_fs);
                            }
                        }
                    }
                    "menu-reset-window" => {
                        if let Some(win) = app.get_webview_window("main") {
                            let _ = win.set_fullscreen(false);
                            let _ = win.set_size(Size::Logical(LogicalSize {
                                width: 1280.0,
                                height: 800.0,
                            }));
                            let _ = win.center();
                        }
                    }
                    "menu-open-bg"
                    | "menu-save-preset"
                    | "menu-load-preset"
                    | "menu-export-gif"
                    | "menu-toggle-ui"
                    | "menu-clear-ripples"
                    | "menu-toggle-rain"
                    | "menu-toggle-sound"
                    | "menu-diagnostics"
                    | "menu-check-updates" => {
                        let _ = app.emit("stillwater:menu", id);
                    }
                    _ => {}
                }
            })
            .on_window_event(|window, event| {
                if let WindowEvent::CloseRequested { .. } = event {
                    let _ = window.emit("stillwater:before-close", ());
                }
            });
    }

    builder
        .run(tauri::generate_context!())
        .expect("error while running Stillwater application");
}
