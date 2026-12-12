import { RefreshCw, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { DesktopUpdateInfo, UpdateProgress } from "@/lib/desktop-bridge";

type Props = {
  open: boolean;
  updateInfo: DesktopUpdateInfo | null;
  progress: UpdateProgress | null;
  installing: boolean;
  errorMessage: string;
  autoCheck: boolean;
  onToggleAutoCheck: (enabled: boolean) => void;
  onInstall: () => void;
  onClose: () => void;
};

export function DesktopUpdateModal({
  open,
  updateInfo,
  progress,
  installing,
  errorMessage,
  autoCheck,
  onToggleAutoCheck,
  onInstall,
  onClose,
}: Props) {
  if (!open || !updateInfo) return null;

  const hasUpdate = Boolean(updateInfo.available && updateInfo.installAndRelaunch);
  const percent = progress?.percent ?? 0;

  return (
    <div
      className="water-update-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stillwater-update-title"
    >
      <div className="water-update-card">
        <div className="water-update-head">
          <div>
            <span className="water-tools-label">STILLWATER AUTO UPDATER</span>
            <h2 id="stillwater-update-title">
              {hasUpdate
                ? `Phiên bản mới v${updateInfo.version ?? ""}`
                : "Bạn đang dùng bản mới nhất"}
            </h2>
          </div>
          <Button
            type="button"
            variant="waterIcon"
            size="icon"
            onClick={onClose}
            disabled={installing}
            aria-label="Đóng thông báo cập nhật"
          >
            <X size={16} />
          </Button>
        </div>

        <div className="water-update-meta">
          <span>Hiện tại: v{updateInfo.currentVersion ?? "1.0.0"}</span>
          <span className="water-update-badge">
            <ShieldCheck size={14} />
            <span>Xác thực chữ ký số</span>
          </span>
        </div>

        {hasUpdate && updateInfo.body && <p className="water-update-notes">{updateInfo.body}</p>}

        {!hasUpdate && !errorMessage && (
          <p className="water-update-notes">
            Stillwater sẽ tự động kiểm tra bản phát hành mới có chữ ký hợp lệ và hỏi xác nhận trước
            khi cài đặt.
          </p>
        )}

        {installing && (
          <div className="water-update-progress" aria-live="polite">
            <div className="water-update-bar">
              <div className="water-update-bar-fill" style={{ width: `${percent}%` }} />
            </div>
            <span>Đang tải &amp; kiểm tra chữ ký… {percent}%</span>
          </div>
        )}

        {errorMessage && <p className="water-ai-status text-left">{errorMessage}</p>}

        <label className="water-update-check">
          <input
            type="checkbox"
            checked={autoCheck}
            onChange={(e) => onToggleAutoCheck(e.target.checked)}
            disabled={installing}
          />
          <span>Tự động kiểm tra cập nhật khi mở ứng dụng</span>
        </label>

        <div className="water-bg-row">
          {hasUpdate && (
            <Button type="button" variant="water" onClick={onInstall} disabled={installing}>
              <RefreshCw size={16} className={installing ? "animate-spin" : ""} />
              <span>{installing ? "Đang cài đặt…" : "Cập nhật & Khởi động lại"}</span>
            </Button>
          )}
          <Button type="button" variant="water" onClick={onClose} disabled={installing}>
            <span>{hasUpdate ? "Để sau" : "Đóng"}</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
