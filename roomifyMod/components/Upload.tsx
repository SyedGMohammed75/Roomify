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
  MAX_UPLOAD_SIZE_MB,
  PROGRESS_INTERVAL_MS,
  PROGRESS_STEP,
  REDIRECT_DELAY_MS,
} from "../../lib/constants";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png"];

const Upload = ({ onComplete, onAuthRequired, className = "" }: UploadProps) => {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
      onAuthRequired?.();
      return;
    }

    if (!ALLOWED_IMAGE_TYPES.includes(nextFile.type)) {
      setErrorMessage("Please upload a JPG or PNG floor plan image.");
      return;
    }

    if (nextFile.size > MAX_UPLOAD_SIZE_MB * 1024 * 1024) {
      setErrorMessage(`File exceeds the ${MAX_UPLOAD_SIZE_MB} MB limit.`);
      return;
    }

    setErrorMessage(null);
    clearUploadTimers();
    setFile(nextFile);
    setProgress(0);
    setIsDragging(false);

    const reader = new FileReader();

    reader.onerror = () => {
      setFile(null);
      setProgress(0);
      setErrorMessage("Could not read the selected file. Please try again.");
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
              void onComplete?.(base64Data, nextFile.name);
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
      onAuthRequired?.();
      event.target.value = "";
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
    if (!isSignedIn) return;
    setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (!isSignedIn) return;
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);

    if (!isSignedIn) {
      onAuthRequired?.();
      return;
    }

    const droppedFile = event.dataTransfer.files?.[0];
    if (droppedFile) {
      processFile(droppedFile);
    }
  };

  return (
    <div className={`upload ${className}`.trim()}>
      {!file ? (
        <>
          <div
            className={`dropzone ${isDragging ? "is-dragging" : ""}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => {
              if (!isSignedIn) {
                onAuthRequired?.();
              }
            }}
          >
            {isSignedIn && (
              <input
                type="file"
                className="drop-input"
                accept=".jpg,.jpeg,.png"
                onChange={handleChange}
              />
            )}

            <div className="drop-content">
              <div className="drop-icon">
                <UploadIcon size={20} />
              </div>
              <p>
                {isSignedIn
                  ? "Click to upload or drag and drop"
                  : "Sign in with Puter to upload your floor plan"}
              </p>
              <p className="help">
                JPG or PNG • Maximum file size {MAX_UPLOAD_SIZE_MB} MB
              </p>
            </div>
          </div>
          {errorMessage && (
            <p className="mt-2 text-xs font-medium text-red-600 text-center">
              {errorMessage}
            </p>
          )}
        </>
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
