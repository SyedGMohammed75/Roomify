import { useCallback, useEffect, useRef, useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from "react-router";
import {
  AlertTriangle,
  Box,
  Check,
  Columns2,
  Download,
  Loader2,
  Maximize2,
  RefreshCw,
  Share2,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";

import type { Route } from "./+types/visualizer.$id";
import type { AuthContext } from "../root";
import Button from "../../components/ui/Button";
import CompareSlider from "../../components/CompareSlider";
import AuthRequiredModal from "../../components/AuthRequiredModal";
import { generate3DView } from "../../../lib/ai.action";
import {
  createProject,
  getProjectById,
  updateProject,
} from "../../../lib/puter.action";
import {
  SHARE_STATUS_RESET_DELAY_MS,
  STYLE_PRESETS,
} from "../../../lib/constants";
import { downloadImage } from "../../../lib/utils";

export function meta({ params }: Route.MetaArgs) {
  return [
    { title: `Visualizer ${params.id ? `• ${params.id}` : ""} | Roomify` },
    {
      name: "description",
      content: "Convert 2D floor plans into photorealistic top-down 3D architectural renders.",
    },
  ];
}

const VisualizerId = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as VisualizerLocationState | null) ?? null;

  const { isSignedIn, userId, userName, signIn } =
    useOutletContext<AuthContext>();

  const initialSource = state?.initialImage || state?.image || null;
  const initialRender = state?.initialRender || null;

  const [project, setProject] = useState<DesignItem | null>(() =>
    initialSource && id
      ? {
          id,
          name: state?.name || `Residence ${id.slice(-4)}`,
          sourceImage: initialSource,
          renderedImage: initialRender,
          timestamp: Date.now(),
          ownerId: state?.ownerId ?? userId ?? null,
          sharedBy: state?.sharedBy ?? null,
          isPublic: state?.isPublic ?? false,
          stylePreset: STYLE_PRESETS[0].id,
        }
      : null,
  );

  const [projectName, setProjectName] = useState<string>(
    state?.name || (id ? `Residence ${id.slice(-4)}` : "Untitled Space"),
  );
  const [sourceImage, setSourceImage] = useState<string | null>(initialSource);
  const [renderedImage, setRenderedImage] = useState<string | null>(
    initialRender,
  );
  const [stylePreset, setStylePreset] = useState<string>(STYLE_PRESETS[0].id);
  const [customNotes, setCustomNotes] = useState<string>("");

  const [isLoadingProject, setIsLoadingProject] = useState<boolean>(
    !initialSource,
  );
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [shareStatus, setShareStatus] = useState<ShareStatus>("idle");
  const [exportDone, setExportDone] = useState<boolean>(false);
  const [compareMode, setCompareMode] = useState<"slider" | "side-by-side">(
    "slider",
  );
  const [activeCanvasView, setActiveCanvasView] = useState<"render" | "source">(
    "render",
  );
  const [isFullscreenOpen, setIsFullscreenOpen] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);

  const hasInitialGenerated = useRef(false);
  const shareTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (shareTimeoutRef.current) {
        clearTimeout(shareTimeoutRef.current);
      }
    };
  }, []);

  // Load project from Puter KV (or featured demos) when opened directly or refreshed
  useEffect(() => {
    if (!id) return;

    let cancelled = false;

    const load = async () => {
      if (!initialSource) {
        setIsLoadingProject(true);
      }

      const fetched = await getProjectById({ id });
      if (cancelled) return;

      if (fetched) {
        setProject(fetched);
        setProjectName(fetched.name || `Residence ${id.slice(-4)}`);
        setSourceImage(fetched.sourceImage);
        setRenderedImage(fetched.renderedImage ?? null);
        if (fetched.stylePreset) {
          setStylePreset(fetched.stylePreset);
        }
        if (fetched.customNotes) {
          setCustomNotes(fetched.customNotes);
        }
      }

      setIsLoadingProject(false);
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [id, initialSource, isSignedIn]);

  const runGeneration = useCallback(
    async (
      targetSource: string,
      selectedStyle = stylePreset,
      notes = customNotes,
    ) => {
      if (!id) return;

      if (!isSignedIn) {
        setIsAuthModalOpen(true);
        return;
      }

      setIsProcessing(true);
      setErrorMessage(null);

      try {
        const result = await generate3DView({
          sourceImage: targetSource,
          projectId: id,
          stylePreset: selectedStyle,
          customNotes: notes,
        });

        setRenderedImage(result.renderedImage);
        setActiveCanvasView("render");

        const itemToSave: DesignItem = {
          id,
          name: projectName.trim() || `Residence ${id.slice(-4)}`,
          sourceImage: targetSource,
          sourcePath: project?.sourcePath ?? null,
          renderedImage: result.renderedImage,
          renderedPath: result.renderedPath ?? null,
          timestamp: project?.timestamp ?? Date.now(),
          ownerId: project?.ownerId ?? userId ?? null,
          isPublic: project?.isPublic ?? false,
          sharedBy: project?.sharedBy ?? null,
          sharedAt: project?.sharedAt ?? null,
          stylePreset: selectedStyle,
          customNotes: notes.trim() || null,
        };

        const saved = await createProject({
          item: itemToSave,
          visibility: itemToSave.isPublic ? "public" : "private",
        });

        if (saved) {
          setProject(saved);
          setSourceImage(saved.sourceImage);
          if (saved.renderedImage) {
            setRenderedImage(saved.renderedImage);
          }
        }
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : typeof err === "object" && err && "message" in err
              ? String((err as { message: unknown }).message)
              : "Failed to generate 3D visualization. Please try again.";
        setErrorMessage(message);
      } finally {
        setIsProcessing(false);
      }
    },
    [id, isSignedIn, project, projectName, stylePreset, customNotes, userId],
  );

  // Trigger initial render automatically for freshly uploaded plans
  useEffect(() => {
    if (
      isLoadingProject ||
      hasInitialGenerated.current ||
      !sourceImage ||
      renderedImage ||
      isProcessing
    ) {
      return;
    }

    hasInitialGenerated.current = true;
    void runGeneration(sourceImage);
  }, [
    isLoadingProject,
    sourceImage,
    renderedImage,
    isProcessing,
    runGeneration,
  ]);

  const handleRenameBlur = async () => {
    const trimmed = projectName.trim();
    if (!id || !trimmed || !project || trimmed === project.name) return;

    const updated = await updateProject(id, { name: trimmed });
    if (updated) {
      setProject(updated);
    }
  };

  const handleExport = async () => {
    const targetUrl = renderedImage || sourceImage;
    if (!targetUrl) return;

    const slug = (projectName || "roomify-render")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const ok = await downloadImage(targetUrl, `${slug || "roomify"}-3d.png`);
    if (ok) {
      setExportDone(true);
      setTimeout(() => setExportDone(false), SHARE_STATUS_RESET_DELAY_MS);
    }
  };

  const handleShareToggle = async () => {
    if (!id || !renderedImage) return;

    if (!isSignedIn) {
      setIsAuthModalOpen(true);
      return;
    }

    setShareStatus("saving");

    const nextPublic = !project?.isPublic;
    const updated = await updateProject(id, {
      isPublic: nextPublic,
      sharedBy: nextPublic ? userName || "Creator" : null,
      sharedAt: nextPublic ? new Date().toISOString() : null,
      publicPath: nextPublic ? renderedImage : null,
    });

    if (updated) {
      setProject(updated);
    }

    if (nextPublic && typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(window.location.href).catch(() => null);
    }

    setShareStatus("done");
    if (shareTimeoutRef.current) {
      clearTimeout(shareTimeoutRef.current);
    }
    shareTimeoutRef.current = setTimeout(() => {
      setShareStatus("idle");
    }, SHARE_STATUS_RESET_DELAY_MS);
  };

  const handleAuthConfirm = async () => {
    setIsAuthModalOpen(false);
    try {
      const signedIn = await signIn();
      if (signedIn && sourceImage && !renderedImage) {
        hasInitialGenerated.current = true;
        void runGeneration(sourceImage);
      }
    } catch (error) {
      console.error(`Sign in failed: ${error}`);
    }
  };

  if (isLoadingProject) {
    return (
      <div className="visualizer-route loading">
        <div className="flex items-center gap-2 text-zinc-600">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
          <span>Loading studio workspace...</span>
        </div>
      </div>
    );
  }

  if (!sourceImage) {
    return (
      <div className="visualizer-route px-4">
        <div className="bg-white rounded-2xl border border-zinc-200 shadow-lg p-8 max-w-md w-full text-center space-y-4">
          <h2 className="text-2xl font-serif font-bold text-black">
            {isSignedIn ? "Project not found" : "Sign in to view project"}
          </h2>
          <p className="text-sm text-zinc-500">
            {isSignedIn
              ? "We couldn't locate this floor plan in your workspace. Upload a new 2D plan to generate a 3D render."
              : "This space may be stored in your private Puter workspace. Sign in with Puter to load it or return home to upload a new floor plan."}
          </p>
          <div className="flex flex-col gap-2">
            {!isSignedIn && (
              <Button onClick={() => void signIn()} fullWidth>
                Sign in with Puter
              </Button>
            )}
            <Button
              variant={isSignedIn ? "primary" : "outline"}
              onClick={() => navigate("/")}
              fullWidth
            >
              Back to Home
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const displayedImage =
    activeCanvasView === "render" && renderedImage
      ? renderedImage
      : sourceImage;

  const isDemoProject = project?.ownerId === "community-demo";
  const canModifyShare = !isDemoProject && (!project?.ownerId || project.ownerId === userId);

  return (
    <div className="visualizer">
      {/* Topbar */}
      <header className="topbar">
        <Link to="/" className="brand">
          <Box className="logo" />
          <span className="name">Roomify</span>
        </Link>

        <Button
          variant="ghost"
          size="small"
          className="exit"
          onClick={() => navigate("/")}
        >
          <X className="icon" />
          Exit Studio
        </Button>
      </header>

      <div className="content">
        {/* Main Render Panel */}
        <section className="panel">
          <div className="panel-header">
            <div className="panel-meta">
              <p>
                {isProcessing
                  ? "Rendering in Progress"
                  : renderedImage
                    ? "3D Architectural Render Ready"
                    : "2D Source Loaded"}
              </p>

              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                onBlur={handleRenameBlur}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.currentTarget.blur();
                  }
                }}
                disabled={isDemoProject}
                aria-label="Project Name"
                className="text-2xl font-serif font-bold text-black bg-transparent border-b border-transparent focus:border-primary focus:outline-none w-full max-w-md"
              />

              <p className="note">
                {project?.sharedBy
                  ? `Shared by ${project.sharedBy}`
                  : "Private workspace • Auto-saved to Puter"}
              </p>
            </div>

            <div className="panel-actions">
              {renderedImage && (
                <div className="inline-flex rounded-lg border border-zinc-200 p-0.5 bg-zinc-50">
                  <button
                    type="button"
                    onClick={() => setActiveCanvasView("render")}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      activeCanvasView === "render"
                        ? "bg-white text-black shadow-sm"
                        : "text-zinc-500 hover:text-black"
                    }`}
                  >
                    3D Render
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveCanvasView("source")}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      activeCanvasView === "source"
                        ? "bg-white text-black shadow-sm"
                        : "text-zinc-500 hover:text-black"
                    }`}
                  >
                    2D Plan
                  </button>
                </div>
              )}

              <Button
                variant="secondary"
                size="small"
                onClick={() => setIsFullscreenOpen(true)}
                title="Expand preview"
              >
                <Maximize2 className="w-3.5 h-3.5 mr-1.5" />
                Inspect
              </Button>

              <Button
                size="small"
                className="export"
                disabled={!renderedImage || isProcessing}
                onClick={handleExport}
              >
                {exportDone ? (
                  <>
                    <Check className="w-3.5 h-3.5 mr-1.5" />
                    Exported
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5 mr-1.5" />
                    Export PNG
                  </>
                )}
              </Button>

              {canModifyShare && (
                <Button
                  size="small"
                  className="share"
                  disabled={!renderedImage || isProcessing || shareStatus === "saving"}
                  onClick={handleShareToggle}
                >
                  {shareStatus === "saving" ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                      Saving...
                    </>
                  ) : shareStatus === "done" ? (
                    <>
                      <Check className="w-3.5 h-3.5 mr-1.5" />
                      {project?.isPublic ? "Link Copied" : "Unshared"}
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5 mr-1.5" />
                      {project?.isPublic ? "Shared" : "Share"}
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>

          {/* Style & Regeneration Controls (QoL) */}
          <div className="px-5 py-3.5 bg-zinc-50/80 border-b border-zinc-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 mr-1 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-primary" />
                Style:
              </span>
              {STYLE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isProcessing}
                  onClick={() => setStylePreset(preset.id)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition-all cursor-pointer disabled:opacity-50 ${
                    stylePreset === preset.id
                      ? "bg-primary text-white border-primary shadow-sm"
                      : "bg-white text-zinc-700 border-zinc-200 hover:border-zinc-300"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                disabled={isProcessing}
                placeholder="Optional notes (e.g. herringbone oak, warm lighting)"
                className="px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-primary min-w-[240px]"
              />
              <Button
                size="small"
                variant="secondary"
                disabled={isProcessing}
                onClick={() => void runGeneration(sourceImage, stylePreset, customNotes)}
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 mr-1.5 ${isProcessing ? "animate-spin" : ""}`}
                />
                {renderedImage ? "Regenerate" : "Generate 3D"}
              </Button>
            </div>
          </div>

          {errorMessage && (
            <div className="px-5 py-3 bg-red-50 border-b border-red-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-red-700">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
              <Button
                size="small"
                variant="outline"
                onClick={() => void runGeneration(sourceImage, stylePreset, customNotes)}
              >
                Retry
              </Button>
            </div>
          )}

          {/* Render Area */}
          <div className={`render-area ${isProcessing ? "is-processing" : ""}`}>
            {displayedImage ? (
              <img
                src={displayedImage}
                alt={
                  activeCanvasView === "render" && renderedImage
                    ? `${projectName} 3D Render`
                    : `${projectName} 2D Floor Plan`
                }
                className="render-img max-h-[640px]"
              />
            ) : (
              <div className="render-placeholder">
                <img
                  src={sourceImage}
                  alt="Floor plan fallback"
                  className="render-fallback max-h-[640px]"
                />
              </div>
            )}

            {isProcessing && (
              <div className="render-overlay">
                <div className="rendering-card">
                  <Loader2 className="spinner" />
                  <p className="title">Generating 3D Architectural Render...</p>
                  <p className="subtitle">
                    Extruding walls, mapping fixtures, and lighting materials
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Before / After Comparison Panel */}
        {renderedImage && (
          <section className="panel compare">
            <div className="panel-header">
              <div className="panel-meta">
                <h3>Before &amp; After Comparison</h3>
                <p className="hint">
                  {compareMode === "slider"
                    ? "Drag handle or use Left/Right arrow keys to inspect geometry alignment"
                    : "Viewing original 2D plan alongside the 3D architectural render"}
                </p>
              </div>

              <div className="inline-flex rounded-lg border border-zinc-200 p-0.5 bg-zinc-50">
                <button
                  type="button"
                  onClick={() => setCompareMode("slider")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    compareMode === "slider"
                      ? "bg-white text-black shadow-sm"
                      : "text-zinc-500 hover:text-black"
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Slider
                </button>
                <button
                  type="button"
                  onClick={() => setCompareMode("side-by-side")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    compareMode === "side-by-side"
                      ? "bg-white text-black shadow-sm"
                      : "text-zinc-500 hover:text-black"
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" />
                  Side-by-Side
                </button>
              </div>
            </div>

            <CompareSlider
              beforeImage={sourceImage}
              afterImage={renderedImage}
              mode={compareMode}
            />
          </section>
        )}
      </div>

      {/* Fullscreen Lightbox Inspection */}
      {isFullscreenOpen && displayedImage && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsFullscreenOpen(false)}
        >
          <button
            type="button"
            aria-label="Close preview"
            onClick={() => setIsFullscreenOpen(false)}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={displayedImage}
            alt={projectName}
            className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      <AuthRequiredModal
        isOpen={isAuthModalOpen}
        onConfirm={handleAuthConfirm}
        onCancel={() => setIsAuthModalOpen(false)}
      />
    </div>
  );
};

export default VisualizerId;
