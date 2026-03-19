import { storefrontFetch } from "@/lib/shopify/client";
import {
  CATEGORY_IMAGES_BY_ID_QUERY,
  UNIVERSITIES_QUERY,
  UNIVERSITY_BY_HANDLE_QUERY,
} from "@/lib/shopify/queries";

type Field = { value: string | null } | null;
type ValueField = { value: string | null } | null;

type PageInfo = {
  hasNextPage: boolean;
  endCursor: string | null;
};

type ThumbnailReference =
  | {
      __typename: "MediaImage";
      image: {
        thumbnailUrl: string;
        originalUrl: string;
        altText: string | null;
        width: number | null;
        height: number | null;
      } | null;
    }
  | {
      __typename: "GenericFile";
      url: string;
      alt: string | null;
      previewImage: {
        thumbnailUrl: string;
        originalUrl: string;
        altText: string | null;
        width: number | null;
        height: number | null;
      } | null;
    }
  | null;

type CategoryNodeRaw = {
  id: string;
  handle: string;
  category: Field;
  description: Field;
  displayOrder: Field;
  images: ValueField;
};

type UniversityNodeRaw = {
  id: string;
  handle: string;
  univ: Field;
  isActive: Field;
  displayOrder: Field;
  thumbnail: { reference: ThumbnailReference } | null;
  categoryList:
    | {
        references:
          | {
              nodes: CategoryNodeRaw[];
            }
          | null;
      }
    | null;
};

type UniversitiesQueryData = {
  metaobjects: {
    pageInfo: PageInfo;
    nodes: UniversityNodeRaw[];
  };
};

type UniversityByHandleQueryData = {
  metaobject: UniversityNodeRaw | null;
};

type ImageNodeRaw =
  | {
      __typename: "MediaImage";
      id: string;
      image: {
        thumbnailUrl: string;
        originalUrl: string;
        altText: string | null;
        width: number | null;
        height: number | null;
      } | null;
    }
  | {
      __typename: "GenericFile";
      id: string;
      url: string;
      alt: string | null;
      previewImage: {
        thumbnailUrl: string;
        originalUrl: string;
        altText: string | null;
        width: number | null;
        height: number | null;
      } | null;
    };

type CategoryImagesByIdQueryData = {
  node:
    | {
        id: string;
        handle: string;
        category: Field;
        description: Field;
        displayOrder: Field;
        images:
          | {
              value: string | null;
              references:
                | {
                    pageInfo: PageInfo;
                    nodes: ImageNodeRaw[];
                  }
                | null;
            }
          | null;
      }
    | null;
};

export const INITIAL_IMAGE_COUNT = 6;

export type UniversitySummary = {
  id: string;
  handle: string;
  name: string;
  isActive: boolean;
  displayOrder: number;
  thumbnailUrl: string | null;
  thumbnailAlt: string;
};

export type CategorySummary = {
  id: string;
  handle: string;
  name: string;
  description: string;
  displayOrder: number;
  imageCount: number;
};

export type UniversityDetail = UniversitySummary & {
  categories: CategorySummary[];
};

export type GalleryImage = {
  id: string;
  thumbnailUrl: string;
  originalUrl: string;
  alt: string;
  width: number | null;
  height: number | null;
};

export type CategoryImagesResult = {
  category:
    | {
        id: string;
        handle: string;
        name: string;
        description: string;
        displayOrder: number;
      }
    | null;
  images: GalleryImage[];
  pageInfo: PageInfo;
};

const EMPTY_PAGE_INFO: PageInfo = {
  hasNextPage: false,
  endCursor: null,
};

function normalizeImageUrl(url: string): string {
  if (url.startsWith("//")) {
    return `https:${url}`;
  }
  return url;
}

function fieldValue(field: Field): string {
  return field?.value?.trim() ?? "";
}

function toBoolean(field: Field): boolean {
  const value = fieldValue(field).toLowerCase();
  return value === "true" || value === "1";
}

function toNumber(field: Field): number {
  const n = Number(fieldValue(field));
  return Number.isFinite(n) ? n : 0;
}

function countReferencedMedia(field: ValueField): number {
  const raw = field?.value?.trim() ?? "";
  if (raw === "") {
    return 0;
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter((item) => typeof item === "string" && item !== "").length;
    }
    if (typeof parsed === "string" && parsed !== "") {
      return 1;
    }
  } catch {
    // valueがJSON以外で返るケースを想定して、gid形式を数える
  }

  const gidMatches = raw.match(/gid:\/\/shopify\/[A-Za-z]+\/\d+/g);
  if (gidMatches) {
    return gidMatches.length;
  }

  return 0;
}

function mapThumbnail(reference: ThumbnailReference): {
  thumbnailUrl: string;
  alt: string;
} | null {
  if (!reference) {
    return null;
  }

  if (reference.__typename === "MediaImage") {
    if (!reference.image?.thumbnailUrl && !reference.image?.originalUrl) {
      return null;
    }

    const thumbnailUrl = reference.image?.thumbnailUrl ?? reference.image?.originalUrl;
    if (!thumbnailUrl) {
      return null;
    }

    return {
      thumbnailUrl: normalizeImageUrl(thumbnailUrl),
      alt: reference.image.altText ?? "",
    };
  }

  const thumbnailUrl = reference.previewImage?.thumbnailUrl ?? reference.url;

  return {
    thumbnailUrl: normalizeImageUrl(thumbnailUrl),
    alt: reference.previewImage?.altText ?? reference.alt ?? "",
  };
}

function mapCategory(node: CategoryNodeRaw): CategorySummary {
  return {
    id: node.id,
    handle: node.handle,
    name: fieldValue(node.category),
    description: fieldValue(node.description),
    displayOrder: toNumber(node.displayOrder),
    imageCount: countReferencedMedia(node.images),
  };
}

function mapImage(node: ImageNodeRaw): GalleryImage | null {
  if (node.__typename === "MediaImage") {
    if (!node.image?.thumbnailUrl || !node.image?.originalUrl) {
      return null;
    }

    return {
      id: node.id,
      thumbnailUrl: normalizeImageUrl(node.image.thumbnailUrl),
      originalUrl: normalizeImageUrl(node.image.originalUrl),
      alt: node.image.altText ?? "",
      width: node.image.width,
      height: node.image.height,
    };
  }

  const thumbnailUrl = node.previewImage?.thumbnailUrl ?? node.url;
  const originalUrl = node.url || node.previewImage?.originalUrl;

  if (!thumbnailUrl || !originalUrl) {
    return null;
  }

  return {
    id: node.id,
    thumbnailUrl: normalizeImageUrl(thumbnailUrl),
    originalUrl: normalizeImageUrl(originalUrl),
    alt: node.alt ?? node.previewImage?.altText ?? "",
    width: node.previewImage?.width ?? null,
    height: node.previewImage?.height ?? null,
  };
}

export async function getUniversities(): Promise<UniversitySummary[]> {
  const data = await storefrontFetch<UniversitiesQueryData>(UNIVERSITIES_QUERY, {
    first: 50,
  });

  return data.metaobjects.nodes
    .map((node) => {
      const thumbnail = mapThumbnail(node.thumbnail?.reference ?? null);

      return {
        id: node.id,
        handle: node.handle,
        name: fieldValue(node.univ),
        isActive: toBoolean(node.isActive),
        displayOrder: toNumber(node.displayOrder),
        thumbnailUrl: thumbnail?.thumbnailUrl ?? null,
        thumbnailAlt: thumbnail?.alt ?? "",
      };
    })
    .filter((node) => node.isActive)
    .sort((a, b) => a.displayOrder - b.displayOrder);
}

export async function getUniversityByHandle(
  univHandle: string,
): Promise<UniversityDetail | null> {
  const data = await storefrontFetch<UniversityByHandleQueryData>(
    UNIVERSITY_BY_HANDLE_QUERY,
    { univHandle },
  );

  const node = data.metaobject;

  if (!node) {
    return null;
  }

  const thumbnail = mapThumbnail(node.thumbnail?.reference ?? null);

  const categories = (node.categoryList?.references?.nodes ?? [])
    .map(mapCategory)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  return {
    id: node.id,
    handle: node.handle,
    name: fieldValue(node.univ),
    isActive: toBoolean(node.isActive),
    displayOrder: toNumber(node.displayOrder),
    thumbnailUrl: thumbnail?.thumbnailUrl ?? null,
    thumbnailAlt: thumbnail?.alt ?? "",
    categories,
  };
}

export async function getCategoryImagesById(
  categoryId: string,
  options?: {
    first?: number;
    after?: string | null;
  },
): Promise<CategoryImagesResult> {
  const first = Math.min(Math.max(options?.first ?? INITIAL_IMAGE_COUNT, 1), 24);

  const data = await storefrontFetch<CategoryImagesByIdQueryData>(
    CATEGORY_IMAGES_BY_ID_QUERY,
    {
      categoryId,
      first,
      after: options?.after ?? null,
    },
  );

  const node = data.node;

  if (!node) {
    return {
      category: null,
      images: [],
      pageInfo: EMPTY_PAGE_INFO,
    };
  }

  const references = node.images?.references;
  const rawImageValue = node.images?.value ?? "";

  if (!references && rawImageValue.includes("gid://shopify/MediaImage/")) {
    throw new Error(
      "Shopify Storefront Access Token に `unauthenticated_read_product_listings` スコープが不足しています。トークン再発行後に再実行してください。",
    );
  }

  return {
    category: {
      id: node.id,
      handle: node.handle,
      name: fieldValue(node.category),
      description: fieldValue(node.description),
      displayOrder: toNumber(node.displayOrder),
    },
    images: (references?.nodes ?? [])
      .map(mapImage)
      .filter((image): image is GalleryImage => image !== null),
    pageInfo: references?.pageInfo ?? EMPTY_PAGE_INFO,
  };
}
