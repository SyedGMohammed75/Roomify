import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useOutletContext } from "react-router";
import {
  ArrowRight,
  ArrowUpRight,
  Clock,
  Compass,
  Layers,
  Loader2,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";

import type { Route } from "./+types/home";
import type { AuthContext } from "../root";
import Navbar from "../../components/Navbar";
import Button from "../../components/ui/Button";
import Upload from "../../components/Upload";
import AuthRequiredModal from "../../components/AuthRequiredModal";
import {
  createProject,
  deleteProject,
  getProjects,
} from "../../../lib/puter.action";
import { FEATURED_DEMO_PROJECTS } from "../../../lib/constants";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Roomify — AI 3D Floor Plan Visualizer" },
    {
      name: "description",
      content:
        "Roomify is an AI-first architectural design environment that turns 2D floor plans into photorealistic top-down 3D renders.",
    },
  ];
}

const formatProjectTitle = (fileName?: string, fallbackId?: string) => {
  if (!fileName) return `Residence ${fallbackId?.slice(-4) ?? ""}`.trim();
  const base = fileName.replace(/\.[^/.]+$/, "").replace(/[-_]+/g, " ").trim();
  if (!base) return `Residence ${fallbackId?.slice(-4) ?? ""}`.trim();
  return base.replace(/\b\w/g, (c) => c.toUpperCase());
};

export default function Home() {
  const navigate = useNavigate();
  const { isSignedIn, userId, signIn } = useOutletContext<AuthContext>();

  const [projects, setProjects] = useState<DesignItem[]>(
    FEATURED_DEMO_PROJECTS,
  );
  const [isLoadingProjects, setIsLoadingProjects] = useState<boolean>(true);
  const [activeFilter, setActiveFilter] = useState<
    "all" | "mine" | "community"
  >("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);

  const loadProjects = useCallback(async () => {
    setIsLoadingProjects(true);
    try {
      const list = await getProjects();
      setProjects(list);
    } finally {
      setIsLoadingProjects(false);
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects, isSignedIn]);

  const handleUploadComplete = async (
    base64Image: string,
    fileName?: string,
  ) => {
    const newId = Date.now().toString();
    const name = formatProjectTitle(fileName, newId);

    const newItem: DesignItem = {
      id: newId,
      name,
      sourceImage: base64Image,
      renderedImage: null,
      timestamp: Date.now(),
      ownerId: userId ?? null,
      isPublic: false,
    };

    const saved = await createProject({
      item: newItem,
      visibility: "private",
    }).catch(() => null);

    navigate(`/visualizer/${newId}`, {
      state: {
        initialImage: saved?.sourceImage || base64Image,
        initialRender: saved?.renderedImage ?? null,
        ownerId: saved?.ownerId ?? userId ?? null,
        name: saved?.name ?? name,
      },
    });

    return true;
  };

  const handleOpenProject = (project: DesignItem) => {
    navigate(`/visualizer/${project.id}`, {
      state: {
        initialImage: project.sourceImage,
        initialRender: project.renderedImage ?? null,
        ownerId: project.ownerId ?? null,
        name: project.name ?? null,
        sharedBy: project.sharedBy ?? null,
        isPublic: project.isPublic ?? false,
      },
    });
  };

  const handleDeleteProject = async (
    event: React.MouseEvent,
    projectId: string,
  ) => {
    event.stopPropagation();

    if (pendingDeleteId !== projectId) {
      setPendingDeleteId(projectId);
      return;
    }

    const ok = await deleteProject(projectId);
    if (ok) {
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
    }
    setPendingDeleteId(null);
  };

  const handleAuthConfirm = async () => {
    setIsAuthModalOpen(false);
    try {
      await signIn();
    } catch (error) {
      console.error(`Puter sign in failed: ${error}`);
    }
  };

  const filteredProjects = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return projects.filter((project) => {
      if (activeFilter === "mine") {
        const isMine =
          isSignedIn &&
          project.ownerId !== "community-demo" &&
          (!project.ownerId || project.ownerId === userId);
        if (!isMine) return false;
      } else if (activeFilter === "community") {
        if (!project.isPublic) return false;
      }

      if (query) {
        const titleMatch = (project.name || "").toLowerCase().includes(query);
        const authorMatch = (project.sharedBy || "")
          .toLowerCase()
          .includes(query);
        return titleMatch || authorMatch;
      }

      return true;
    });
  }, [projects, activeFilter, searchQuery, isSignedIn, userId]);

  const demoProject = FEATURED_DEMO_PROJECTS[0];

  return (
    <div className="home">
      <Navbar />

      <section className="hero">
        <div className="announce">
          <div className="dot">
            <div className="pulse" />
          </div>
          <p>Introducing Roomify 2.0</p>
        </div>

        <h1>
          Build beautiful spaces at the speed of your thought with Roomify
        </h1>
        <p className="subtitle">
          Roomify is an AI-first design environment that helps you visualize,
          render, and ship architectural projects faster than ever!
        </p>

        <div className="actions">
          <a href="#upload" className="cta">
            Start building <ArrowRight className="icon" />
          </a>

          <Button
            variant="outline"
            size="large"
            className="demo"
            onClick={() => handleOpenProject(demoProject)}
          >
            Watch Demo
          </Button>
        </div>

        <div id="upload" className="upload-shell">
          <div className="grid-overlay" />
          <div className="upload-card">
            <div className="upload-head">
              <div className="upload-icon">
                <Layers className="icon" />
              </div>

              <h3>Upload your floor plan</h3>
              <p>Supports JPG and PNG formats up to 50MB</p>
            </div>
            <Upload
              onComplete={handleUploadComplete}
              onAuthRequired={() => setIsAuthModalOpen(true)}
            />
          </div>
        </div>
      </section>

      <section id="projects" className="projects">
        <div className="section-inner">
          <div id="community" className="section-head">
            <div className="copy">
              <h2>Projects</h2>
              <p>
                Your latest work and shared community projects, all in one place
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search projects..."
                  className="pl-9 pr-3 py-2 text-xs bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:border-primary w-full sm:w-52"
                />
              </div>

              <div className="inline-flex rounded-lg border border-zinc-200 p-0.5 bg-zinc-50">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "mine", label: "My Spaces" },
                    { id: "community", label: "Community" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveFilter(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      activeFilter === tab.id
                        ? "bg-white text-black shadow-sm"
                        : "text-zinc-500 hover:text-black"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {isLoadingProjects ? (
            <div className="loading py-12 gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span>Loading projects...</span>
            </div>
          ) : (
            <div className="projects-grid">
              {filteredProjects.length === 0 ? (
                <div className="empty">
                  {activeFilter === "mine" && !isSignedIn
                    ? "Sign in with Puter to view and manage your saved floor plan renders."
                    : "No projects match your current filter. Upload a floor plan above to create one!"}
                </div>
              ) : (
                filteredProjects.map((project) => {
                  const previewSrc =
                    project.renderedImage || project.sourceImage;
                  const isOwnedByUser =
                    isSignedIn &&
                    project.ownerId !== "community-demo" &&
                    (!project.ownerId || project.ownerId === userId);
                  const isConfirmingDelete = pendingDeleteId === project.id;

                  return (
                    <div
                      key={project.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleOpenProject(project)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleOpenProject(project);
                        }
                      }}
                      className="project-card group text-left"
                    >
                      <div className="preview">
                        <img
                          src={previewSrc}
                          alt={project.name || "Project preview"}
                        />
                        <div className="badge">
                          <span>
                            {project.isPublic ? "Community" : "Private"}
                          </span>
                        </div>

                        {isOwnedByUser && (
                          <button
                            type="button"
                            onClick={(e) => void handleDeleteProject(e, project.id)}
                            onMouseLeave={() => {
                              if (isConfirmingDelete) {
                                setPendingDeleteId(null);
                              }
                            }}
                            title={
                              isConfirmingDelete
                                ? "Click again to confirm delete"
                                : "Delete project"
                            }
                            className={`absolute top-3 right-3 px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider border shadow-sm transition-all cursor-pointer flex items-center gap-1 ${
                              isConfirmingDelete
                                ? "bg-red-600 text-white border-red-600"
                                : "bg-white/90 backdrop-blur-md text-zinc-600 border-zinc-200 opacity-0 group-hover:opacity-100 hover:text-red-600"
                            }`}
                          >
                            <Trash2 className="w-3 h-3" />
                            {isConfirmingDelete && <span>Confirm</span>}
                          </button>
                        )}
                      </div>

                      <div className="card-body">
                        <div>
                          <h3>{project.name || "Untitled Space"}</h3>
                          <div className="meta">
                            <Clock size={12} />
                            <span>
                              {new Date(project.timestamp).toLocaleDateString()}
                            </span>
                            <span>
                              {project.sharedBy
                                ? `By ${project.sharedBy}`
                                : project.renderedImage
                                  ? "3D Ready"
                                  : "Draft"}
                            </span>
                          </div>
                        </div>

                        <div className="arrow">
                          <ArrowUpRight size={18} className="icon" />
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </section>

      <section id="partners" className="partners">
        <div className="section-inner">
          <div className="logos">
            {[
              { name: "Studio Nord", icon: Compass },
              { name: "FormaLabs", icon: Layers },
              { name: "ArchGrid", icon: Sparkles },
              { name: "BuildCore", icon: Layers },
              { name: "Atelier V", icon: Compass },
            ].map((partner) => {
              const Icon = partner.icon;
              return (
                <div key={partner.name} className="logo-item group">
                  <div>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span>{partner.name}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <AuthRequiredModal
        isOpen={isAuthModalOpen}
        onConfirm={handleAuthConfirm}
        onCancel={() => setIsAuthModalOpen(false)}
      />
    </div>
  );
}
