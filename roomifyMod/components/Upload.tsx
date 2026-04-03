import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { useOutletContext } from "react-router";
import { CheckCircle2, ImageIcon, UploadIcon } from "lucide-react";

import type { AuthContext } from "../app/root";
import {
  PROGRESS_INTERVAL_MS,
  PROGRESS_STEP,
  REDIRECT_DELAY_MS,
} from "../../lib/constants";

type UploadProps = {
  onComplete?: (base64Data: string) => void;
};

const Upload = ({ onComplete }: UploadProps) => {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [progress, setProgress] = useState(0);

  const progressIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );
  const redirectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { isSignedIn } = useOutletContext<AuthContext>();

  const clearUploadTimers = () => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }

    if (redirectTimeoutRef.current) {
      clearTimeout(redirectTimeoutRef.current);
      redirectTimeoutRef.current = null;
    }
  };

  useEffect(() => clearUploadTimers, []);

  const processFile = (nextFile: File) => {
    if (!isSignedIn) {
      return;
    }

        const MAX_FILE_SIZE_MB = 50;
        if (nextFile.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
                return;
          }

        clearUploadTimers();
    setFile(nextFile);
    setProgress(0);
    setIsDragging(false);

    const reader = new FileReader();

    reader.onerror = () => {
        setFile(null);
          setProgress(0);
           };

    reader.onload = () => {
      const base64Data =
        typeof reader.result === "string" ? reader.result : "";

      progressIntervalRef.current = setInterval(() => {
        setProgress((currentProgress) => {
          const nextProgress = Math.min(currentProgress + PROGRESS_STEP, 100);

          if (nextProgress === 100) {
            clearUploadTimers();
            redirectTimeoutRef.current = setTimeout(() => {
              onComplete?.(base64Data);
            }, REDIRECT_DELAY_MS);
          }

          return nextProgress;
        });
      }, PROGRESS_INTERVAL_MS);
    };

    reader.readAsDataURL(nextFile);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (!isSignedIn) {
      return;
    }

    const nextFile = event.target.files?.[0];

    if (nextFile) {
      processFile(nextFile);
    }

    event.target.value = "";
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();

    if (!isSignedIn) {
      return;
    }

    setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();

    if (!isSignedIn) {
      return;
    }

    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();

    if (!isSignedIn) {
      return;
    }

    setIsDragging(false);

    const droppedFile = event.dataTransfer. files[0];
    const allowedTypes = ['image/jpeg', 'image/png'];
    if (droppedFile && allowedTypes. includes(droppedFile.type)) {
      processFile(droppedFile);
    }

    const nextFile = event.dataTransfer.files?.[0];

    if (nextFile) {
      processFile(nextFile);
    }
  };

  return (
    <div className="upload">
      {!file ? (
        <div
          className={`dropzone ${isDragging ? "is-dragging" : ""}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <input
            type="file"
            className="drop-input"
            accept=".jpg,.jpeg,.png"
            disabled={!isSignedIn}
            onChange={handleChange}
          />

          <div className="drop-content">
            <div className="drop-icon">
              <UploadIcon size={20} />
            </div>
            <p>
              {isSignedIn
                ? "Click to upload or drag and drop"
                : "Sign in or Sign Up with Puter to upload"}
            </p>
            <p className="help">Maximum file size 50 MB</p>
          </div>
        </div>
      ) : (
        <div className="upload-status">
          <div className="status-content">
            <div className="status-icon">
              {progress === 100 ? (
                <CheckCircle2 className="check" />
              ) : (
                <ImageIcon className="image" />
              )}
            </div>

            <h3>{file.name}</h3>
            <div className="progress">
              <div className="bar" style={{ width: `${progress}%` }} />
            </div>
            <p className="status-text">
              {progress < 100 ? "Analyzing Floor Plan..." : "Redirecting..."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default Upload;
