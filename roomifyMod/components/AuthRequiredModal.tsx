import { useEffect } from "react";
import { AlertCircle } from "lucide-react";
import Button from "./ui/Button";

const AuthRequiredModal = ({
  isOpen,
  onConfirm,
  onCancel,
  title = "Sign in to Roomify",
  description = "Connect your Puter account to upload floor plans, generate 3D architectural renders, and save projects to your workspace.",
  confirmLabel = "Sign in with Puter",
}: AuthRequiredModalProps) => {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCancel();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="auth-modal fixed!"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onCancel();
        }
      }}
    >
      <div className="panel">
        <div className="icon">
          <AlertCircle className="alert" />
        </div>

        <h3 id="auth-modal-title">{title}</h3>
        <p>{description}</p>

        <div className="actions">
          <Button
            type="button"
            size="large"
            fullWidth
            className="confirm"
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
          <button
            type="button"
            className="cancel cursor-pointer"
            onClick={onCancel}
          >
            Maybe later
          </button>
        </div>
      </div>
    </div>
  );
};

export default AuthRequiredModal;
