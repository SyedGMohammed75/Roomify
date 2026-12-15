import puter from "@heyputer/puter.js";
import {
    FEATURED_DEMO_PROJECTS,
    PROJECT_KV_PREFIX,
    PUTER_WORKER_URL,
} from "./constants";
import { getOrCreateHostingConfig, uploadImageToHosting } from "./puter.hosting";
import { isHostedUrl } from "./utils";

const MAX_KV_IMAGE_LENGTH = 280_000;

export const signIn = async () => await puter.auth.signIn();

export const signOut = () => puter.auth.signOut();

export const getCurrentUser = async () => {
    try {
        return await puter.auth.getUser();
    } catch {
        return null;
    }
};

const getProjectKey = (id: string) => `${PROJECT_KV_PREFIX}${id}`;

const hasRemoteWorker = () =>
    Boolean(
        PUTER_WORKER_URL &&
            !PUTER_WORKER_URL.includes("localhost") &&
            !PUTER_WORKER_URL.includes("127.0.0.1"),
    );

const syncProjectToWorker = async (
    project: DesignItem,
    visibility: "private" | "public",
) => {
    if (!hasRemoteWorker()) return;

    try {
        await fetch(`${PUTER_WORKER_URL}/api/projects/save`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ project, visibility }),
        });
    } catch (e) {
        console.warn(`Worker sync skipped: ${e}`);
    }
};

export const createProject = async ({
    item,
    visibility = "private",
}: CreateProjectParams): Promise<DesignItem | null> => {
    const projectId = item.id;
    const hosting = await getOrCreateHostingConfig().catch(() => null);
    const user = await getCurrentUser();

    const hostedSource = item.sourceImage
        ? await uploadImageToHosting({
              hosting,
              url: item.sourceImage,
              projectId,
              label: "source",
          })
        : null;

    const hostedRender = item.renderedImage
        ? await uploadImageToHosting({
              hosting,
              url: item.renderedImage,
              projectId,
              label: "rendered",
          })
        : null;

    const resolvedSource =
        hostedSource?.url ||
        (isHostedUrl(item.sourceImage) ? item.sourceImage : item.sourceImage);

    const resolvedRender =
        hostedRender?.url ||
        (item.renderedImage && isHostedUrl(item.renderedImage)
            ? item.renderedImage
            : item.renderedImage || null);

    if (!resolvedSource) {
        return null;
    }

    const isPublic = visibility === "public" || Boolean(item.isPublic);
    const payload: DesignItem = {
        ...item,
        sourceImage: resolvedSource,
        sourcePath: hostedSource?.url || item.sourcePath || null,
        renderedImage: resolvedRender,
        renderedPath: hostedRender?.url || item.renderedPath || null,
        publicPath: isPublic ? hostedRender?.url || resolvedRender || null : null,
        ownerId: item.ownerId ?? user?.uuid ?? null,
        sharedBy: isPublic ? item.sharedBy ?? user?.username ?? "Anonymous" : null,
        sharedAt: isPublic ? item.sharedAt ?? new Date().toISOString() : null,
        isPublic,
        timestamp: item.timestamp || Date.now(),
    };

    try {
        // Avoid exceeding KV max item size if hosting didn't resolve a URL
        const kvItem: DesignItem = {
            ...payload,
            sourceImage:
                payload.sourceImage.length > MAX_KV_IMAGE_LENGTH && hostedSource?.url
                    ? hostedSource.url
                    : payload.sourceImage,
            renderedImage:
                payload.renderedImage &&
                payload.renderedImage.length > MAX_KV_IMAGE_LENGTH &&
                hostedRender?.url
                    ? hostedRender.url
                    : payload.renderedImage,
        };

        await puter.kv.set(getProjectKey(projectId), kvItem);
        await syncProjectToWorker(kvItem, visibility);
        return kvItem;
    } catch (e) {
        console.warn(`Failed to save project to Puter KV: ${e}`);
        return payload;
    }
};

export const getProjects = async (): Promise<DesignItem[]> => {
    const map = new Map<string, DesignItem>();

    try {
        const user = await getCurrentUser();
        if (user) {
            const entries = await puter.kv.list<DesignItem>(
                `${PROJECT_KV_PREFIX}*`,
                true,
            );
            for (const entry of entries) {
                if (entry?.value?.id) {
                    map.set(entry.value.id, entry.value);
                }
            }
        }
    } catch (e) {
        console.warn(`Failed to list projects from Puter KV: ${e}`);
    }

    for (const demo of FEATURED_DEMO_PROJECTS) {
        if (!map.has(demo.id)) {
            map.set(demo.id, demo);
        }
    }

    return Array.from(map.values()).sort((a, b) => b.timestamp - a.timestamp);
};

export const getProjectById = async ({
    id,
}: {
    id: string;
}): Promise<DesignItem | null> => {
    if (!id) return null;

    try {
        const user = await getCurrentUser();
        if (user) {
            const stored = await puter.kv.get<DesignItem>(getProjectKey(id));
            if (stored?.id) return stored;
        }
    } catch (e) {
        console.warn(`Failed to fetch project ${id} from Puter KV: ${e}`);
    }

    const demo = FEATURED_DEMO_PROJECTS.find((item) => item.id === id);
    return demo ?? null;
};

export const updateProject = async (
    id: string,
    patch: Partial<DesignItem>,
): Promise<DesignItem | null> => {
    if (!id) return null;

    const existing = await getProjectById({ id });
    if (!existing) return null;

    const hosting = await getOrCreateHostingConfig().catch(() => null);
    let nextRender = patch.renderedImage ?? existing.renderedImage ?? null;
    let nextRenderPath = patch.renderedPath ?? existing.renderedPath ?? null;

    if (patch.renderedImage && !isHostedUrl(patch.renderedImage)) {
        const hosted = await uploadImageToHosting({
            hosting,
            url: patch.renderedImage,
            projectId: id,
            label: "rendered",
        }).catch(() => null);

        if (hosted?.url) {
            nextRender = hosted.url;
            nextRenderPath = hosted.url;
        }
    }

    const updated: DesignItem = {
        ...existing,
        ...patch,
        renderedImage: nextRender,
        renderedPath: nextRenderPath,
    };

    try {
        await puter.kv.set(getProjectKey(id), updated);
    } catch (e) {
        console.warn(`Failed to update project ${id} in Puter KV: ${e}`);
    }

    return updated;
};

export const deleteProject = async (id: string): Promise<boolean> => {
    if (!id) return false;

    try {
        await puter.kv.del(getProjectKey(id));
        await puter.fs.delete(`projects/${id}`, { recursive: true }).catch(() => null);
        return true;
    } catch (e) {
        console.warn(`Failed to delete project ${id}: ${e}`);
        return false;
    }
};
