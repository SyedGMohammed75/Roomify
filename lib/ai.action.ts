import puter from "@heyputer/puter.js";
import {
    IMAGE_RENDER_DIMENSION,
    ROOMIFY_RENDER_PROMPT,
    STYLE_PRESETS,
} from "./constants";
import { getOrCreateHostingConfig, uploadImageToHosting } from "./puter.hosting";
import {
    blobToDataUrl,
    extractBase64Payload,
    fetchBlobFromUrl,
    imageUrlToPngBlob,
} from "./utils";

const buildRenderPrompt = (stylePreset?: string, customNotes?: string): string => {
    const parts: string[] = [ROOMIFY_RENDER_PROMPT];

    if (stylePreset) {
        const preset = STYLE_PRESETS.find((item) => item.id === stylePreset);
        if (preset) {
            parts.push(`INTERIOR STYLE DIRECTION (${preset.label}):\n${preset.promptHint}`);
        }
    }

    const trimmedNotes = customNotes?.trim();
    if (trimmedNotes) {
        parts.push(`ADDITIONAL ARCHITECTURAL NOTES:\n${trimmedNotes}`);
    }

    return parts.join("\n\n");
};

const normalizeGeneratedImageUrl = async (rawSrc: string): Promise<string> => {
    if (!rawSrc) {
        throw new Error("AI service returned an empty image.");
    }

    if (rawSrc.startsWith("data:") || rawSrc.startsWith("https://")) {
        return rawSrc;
    }

    const fetched = await fetchBlobFromUrl(rawSrc);
    if (fetched) {
        return blobToDataUrl(fetched.blob);
    }

    const pngBlob = await imageUrlToPngBlob(rawSrc);
    if (pngBlob) {
        return blobToDataUrl(pngBlob);
    }

    return rawSrc;
};

export const generate3DView = async ({
    sourceImage,
    projectId,
    stylePreset,
    customNotes,
}: Generate3DViewParams): Promise<RenderCompletePayload> => {
    if (!sourceImage) {
        throw new Error("A 2D floor plan image is required to generate a 3D render.");
    }

    const payload = await extractBase64Payload(sourceImage);
    if (!payload) {
        throw new Error("Could not read the source floor plan image.");
    }

    const prompt = buildRenderPrompt(stylePreset, customNotes);

    const imageElement = await puter.ai.txt2img({
        prompt,
        model: "gemini-2.5-flash-image-preview",
        input_image: payload.base64,
        input_image_mime_type: payload.mimeType,
        ratio: { w: IMAGE_RENDER_DIMENSION, h: IMAGE_RENDER_DIMENSION },
    });

    const rawSrc = imageElement?.src || String(imageElement || "");
    const renderedDataUrl = await normalizeGeneratedImageUrl(rawSrc);

    if (projectId) {
        const hosting = await getOrCreateHostingConfig().catch(() => null);
        const hosted = await uploadImageToHosting({
            hosting,
            url: renderedDataUrl,
            projectId,
            label: "rendered",
        }).catch(() => null);

        if (hosted?.url) {
            return {
                renderedImage: hosted.url,
                renderedPath: hosted.url,
            };
        }
    }

    return {
        renderedImage: renderedDataUrl,
    };
};
