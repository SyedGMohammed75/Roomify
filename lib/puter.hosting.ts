import puter from "@heyputer/puter.js";
import {
    createHostingSlug,
    fetchBlobFromUrl,
    getHostedUrl,
    getImageExtension,
    HOSTING_CONFIG_KEY,
    imageUrlToPngBlob,
    isHostedUrl,
} from "./utils";

export const getOrCreateHostingConfig = async (): Promise<HostingConfig | null> => {
    try {
        const existing = (await puter.kv.get<HostingConfig>(HOSTING_CONFIG_KEY)) ?? null;
        if (existing?.subdomain) {
            return { subdomain: existing.subdomain };
        }

        const existingSubdomains = await puter.hosting.list().catch(() => []);
        const reusable = existingSubdomains.find((entry) =>
            entry.subdomain.startsWith("roomify-"),
        );

        if (reusable?.subdomain) {
            const config = { subdomain: reusable.subdomain };
            await puter.kv.set(HOSTING_CONFIG_KEY, config).catch(() => false);
            return config;
        }

        const subdomain = createHostingSlug();
        const created = await puter.hosting.create(subdomain, ".");
        const config = { subdomain: created.subdomain };
        await puter.kv.set(HOSTING_CONFIG_KEY, config).catch(() => false);
        return config;
    } catch (e) {
        console.warn(`Couldn't initialize hosting config: ${e}`);
        return null;
    }
};

export const uploadImageToHosting = async ({
    hosting,
    url,
    projectId,
    label,
}: StoreHostedImageParams): Promise<HostedAsset | null> => {
    if (!hosting || !url) return null;
    if (isHostedUrl(url)) return { url };

    try {
        let resolved: { blob: Blob; contentType: string } | null = null;

        if (label === "rendered") {
            const pngBlob = await imageUrlToPngBlob(url);
            if (pngBlob) {
                resolved = { blob: pngBlob, contentType: "image/png" };
            }
        }

        if (!resolved) {
            resolved = await fetchBlobFromUrl(url);
        }

        if (!resolved) return null;

        const ext = getImageExtension(resolved.contentType, url);
        const dirPath = `projects/${projectId}`;
        const filePath = `${dirPath}/${label}.${ext}`;

        await puter.fs.mkdir(dirPath, { createMissingParents: true }).catch(() => null);
        await puter.fs.write(filePath, resolved.blob, {
            overwrite: true,
            createMissingParents: true,
        });

        const hostedUrl = getHostedUrl(hosting, filePath);
        return hostedUrl ? { url: hostedUrl } : null;
    } catch (e) {
        console.warn(`Failed to store hosted image: ${e}`);
        return null;
    }
};
