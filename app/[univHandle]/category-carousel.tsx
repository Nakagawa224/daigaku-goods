"use client";

import { gsap } from "gsap";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GalleryImage } from "@/lib/shopify/data";

type PageInfo = {
  hasNextPage: boolean;
  endCursor: string | null;
};

type CategoryCarouselProps = {
  categoryId: string;
  initialImages: GalleryImage[];
  initialPageInfo: PageInfo;
  initialError?: string | null;
};

type CategoryImagesApiResponse = {
  images: GalleryImage[];
  pageInfo: PageInfo;
  error?: string;
};

type ModalImageLoaderProps = {
  visible: boolean;
};

function mergeImages(existing: GalleryImage[], incoming: GalleryImage[]): GalleryImage[] {
  const seen = new Set(existing.map((image) => image.id));
  const next = [...existing];

  for (const image of incoming) {
    if (seen.has(image.id)) {
      continue;
    }

    seen.add(image.id);
    next.push(image);
  }

  return next;
}

function wheelDeltaToPixels(event: WheelEvent): number {
  const dominant = Math.abs(event.deltaY) >= Math.abs(event.deltaX)
    ? event.deltaY
    : event.deltaX;

  if (dominant === 0) {
    return 0;
  }

  const multiplier = event.deltaMode === 1
    ? 16
    : event.deltaMode === 2
      ? window.innerHeight
      : 1;

  return dominant * multiplier;
}

function ModalImageLoader({ visible }: ModalImageLoaderProps) {
  const spinnerRef = useRef<SVGGElement | null>(null);
  const dashRef = useRef<SVGCircleElement | null>(null);
  const pulseRef = useRef<SVGCircleElement | null>(null);

  useEffect(() => {
    if (!visible) {
      return;
    }

    const spinner = spinnerRef.current;
    const dash = dashRef.current;
    const pulse = pulseRef.current;

    if (spinner == null || dash == null || pulse == null) {
      return;
    }

    gsap.set(spinner, { transformOrigin: "50% 50%" });
    gsap.set(pulse, { transformOrigin: "50% 50%" });

    const timeline = gsap.timeline({ repeat: -1 });
    timeline
      .to(
        spinner,
        {
          rotation: 360,
          duration: 1.2,
          ease: "none",
        },
        0,
      )
      .to(
        dash,
        {
          strokeDashoffset: -96,
          duration: 1.2,
          ease: "sine.inOut",
          yoyo: true,
          repeat: 1,
        },
        0,
      )
      .to(
        pulse,
        {
          scale: 1.35,
          opacity: 0.28,
          duration: 0.6,
          ease: "sine.inOut",
          yoyo: true,
          repeat: 1,
        },
        0,
      );

    return () => {
      timeline.kill();
    };
  }, [visible]);

  if (!visible) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[#0b0f17]/78">
      <div className="flex flex-col items-center gap-2">
        <svg
          width="66"
          height="66"
          viewBox="0 0 66 66"
          aria-hidden="true"
          className="text-zinc-100"
        >
          <circle
            cx="33"
            cy="33"
            r="26"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.18"
            strokeWidth="2"
          />
          <g ref={spinnerRef}>
            <circle
              ref={dashRef}
              cx="33"
              cy="33"
              r="26"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="92 68"
              strokeDashoffset="0"
            />
          </g>
          <circle
            ref={pulseRef}
            cx="33"
            cy="33"
            r="8.5"
            fill="currentColor"
            fillOpacity="0.56"
          />
        </svg>
        <p className="text-[10px] uppercase tracking-[0.2em] text-zinc-200">
          Loading Image
        </p>
      </div>
    </div>
  );
}

export default function CategoryCarousel({
  categoryId,
  initialImages,
  initialPageInfo,
  initialError = null,
}: CategoryCarouselProps) {
  const [images, setImages] = useState(initialImages);
  const [pageInfo, setPageInfo] = useState(initialPageInfo);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError);
  const [selectedImage, setSelectedImage] = useState<GalleryImage | null>(null);
  const [isModalImageLoaded, setIsModalImageLoaded] = useState(false);
  const [isMobileView, setIsMobileView] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const xRef = useRef(0);
  const minXRef = useRef(0);
  const loadingRef = useRef(false);
  const suppressClickUntilRef = useRef(0);
  const touchDragRef = useRef<{
    isPointerDown: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    startTranslateX: number;
    lastX: number;
    lastTime: number;
    velocityX: number;
    axis: "x" | "y" | null;
    moved: boolean;
  }>({
    isPointerDown: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startTranslateX: 0,
    lastX: 0,
    lastTime: 0,
    velocityX: 0,
    axis: null,
    moved: false,
  });

  useEffect(() => {
    loadingRef.current = isLoading;
  }, [isLoading]);

  const clampX = useCallback((x: number) => {
    return Math.max(minXRef.current, Math.min(0, x));
  }, []);

  const getCardStep = useCallback((): number => {
    const track = trackRef.current;
    if (track == null) {
      return 0;
    }

    const firstCard = track.querySelector<HTMLElement>("[data-carousel-card]");
    if (firstCard == null) {
      return 0;
    }

    const style = window.getComputedStyle(track);
    const gapRaw = style.columnGap || style.gap || "0";
    const gap = Number.parseFloat(gapRaw);

    return firstCard.offsetWidth + (Number.isFinite(gap) ? gap : 0);
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 767px)");
    const apply = () => setIsMobileView(mediaQuery.matches);

    apply();
    mediaQuery.addEventListener("change", apply);

    return () => {
      mediaQuery.removeEventListener("change", apply);
    };
  }, []);

  const updateBounds = useCallback(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;

    if (viewport == null || track == null) {
      return;
    }

    minXRef.current = Math.min(0, viewport.clientWidth - track.scrollWidth);
    xRef.current = clampX(xRef.current);

    gsap.set(track, { x: xRef.current });
  }, [clampX]);

  const loadMore = useCallback(async () => {
    if (!pageInfo.hasNextPage || loadingRef.current) {
      return;
    }

    loadingRef.current = true;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const params = new URLSearchParams({
        categoryId,
        first: "6",
      });

      if (pageInfo.endCursor) {
        params.set("after", pageInfo.endCursor);
      }

      const response = await fetch(`/api/category-images?${params.toString()}`, {
        method: "GET",
        cache: "no-store",
      });

      const payload = (await response.json()) as CategoryImagesApiResponse;

      if (response.ok === false) {
        throw new Error(payload.error ?? "カテゴリ画像の取得に失敗しました。");
      }

      setImages((current) => mergeImages(current, payload.images));
      setPageInfo(payload.pageInfo);
    } catch (error) {
      const message = error instanceof Error
        ? error.message
        : "カテゴリ画像の取得に失敗しました。";
      setErrorMessage(message);
    } finally {
      loadingRef.current = false;
      setIsLoading(false);
    }
  }, [categoryId, pageInfo.endCursor, pageInfo.hasNextPage]);

  const maybeLoadMore = useCallback(() => {
    if (!pageInfo.hasNextPage || loadingRef.current) {
      return;
    }

    const viewport = viewportRef.current;
    const track = trackRef.current;

    if (viewport == null || track == null) {
      return;
    }

    const rightEdge = -xRef.current + viewport.clientWidth;
    const remaining = track.scrollWidth - rightEdge;

    if (remaining <= 360) {
      void loadMore();
    }
  }, [loadMore, pageInfo.hasNextPage]);

  const snapToNearestCard = useCallback((velocityX = 0) => {
    if (!isMobileView) {
      return;
    }

    const track = trackRef.current;
    if (track == null) {
      return;
    }

    const cards = track.querySelectorAll<HTMLElement>("[data-carousel-card]");
    if (cards.length === 0) {
      return;
    }

    const step = getCardStep();
    if (step <= 0) {
      return;
    }

    let index = Math.round(-xRef.current / step);
    if (Math.abs(velocityX) > 0.35) {
      index += velocityX < 0 ? 1 : -1;
    }

    const targetIndex = Math.max(0, Math.min(cards.length - 1, index));
    const targetX = clampX(-(targetIndex * step));

    xRef.current = targetX;
    gsap.to(track, {
      x: targetX,
      duration: 0.42,
      ease: "power3.out",
      overwrite: "auto",
      onUpdate: maybeLoadMore,
    });
  }, [clampX, getCardStep, isMobileView, maybeLoadMore]);

  useEffect(() => {
    updateBounds();
    if (isMobileView) {
      snapToNearestCard();
    }
    maybeLoadMore();
  }, [images.length, isMobileView, maybeLoadMore, snapToNearestCard, updateBounds]);

  useEffect(() => {
    updateBounds();

    const onResize = () => {
      updateBounds();
      if (isMobileView) {
        snapToNearestCard();
      }
      maybeLoadMore();
    };

    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
    };
  }, [isMobileView, maybeLoadMore, snapToNearestCard, updateBounds]);

  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;

    if (viewport == null || track == null) {
      return;
    }

    const onWheel = (event: WheelEvent) => {
      if (selectedImage !== null) {
        return;
      }

      const delta = wheelDeltaToPixels(event);
      if (delta === 0) {
        return;
      }

      event.preventDefault();

      const target = clampX(xRef.current - delta * 1.15);
      xRef.current = target;

      gsap.to(track, {
        x: target,
        duration: 0.55,
        ease: "power3.out",
        overwrite: "auto",
        onUpdate: maybeLoadMore,
      });

      maybeLoadMore();
    };

    viewport.addEventListener("wheel", onWheel, { passive: false });

    return () => {
      viewport.removeEventListener("wheel", onWheel);
      gsap.killTweensOf(track);
    };
  }, [clampX, maybeLoadMore, selectedImage]);

  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;

    if (viewport == null || track == null) {
      return;
    }

    const resetDragState = () => {
      touchDragRef.current.isPointerDown = false;
      touchDragRef.current.pointerId = null;
      touchDragRef.current.axis = null;
      touchDragRef.current.moved = false;
      touchDragRef.current.velocityX = 0;
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType !== "touch" || selectedImage !== null) {
        return;
      }

      touchDragRef.current.isPointerDown = true;
      touchDragRef.current.pointerId = event.pointerId;
      touchDragRef.current.startX = event.clientX;
      touchDragRef.current.startY = event.clientY;
      touchDragRef.current.startTranslateX = xRef.current;
      touchDragRef.current.lastX = event.clientX;
      touchDragRef.current.lastTime = performance.now();
      touchDragRef.current.velocityX = 0;
      touchDragRef.current.axis = null;
      touchDragRef.current.moved = false;

      gsap.killTweensOf(track);
    };

    const onPointerMove = (event: PointerEvent) => {
      const state = touchDragRef.current;
      if (!state.isPointerDown || state.pointerId !== event.pointerId) {
        return;
      }

      const deltaX = event.clientX - state.startX;
      const deltaY = event.clientY - state.startY;

      if (state.axis === null && (Math.abs(deltaX) > 8 || Math.abs(deltaY) > 8)) {
        state.axis = Math.abs(deltaX) > Math.abs(deltaY) ? "x" : "y";
      }

      if (state.axis !== "x") {
        return;
      }

      event.preventDefault();
      state.moved = true;

      const nextX = clampX(state.startTranslateX + deltaX);
      xRef.current = nextX;
      gsap.set(track, { x: nextX });

      const now = performance.now();
      const dt = now - state.lastTime;
      if (dt > 0) {
        state.velocityX = (event.clientX - state.lastX) / dt;
      }
      state.lastX = event.clientX;
      state.lastTime = now;

      maybeLoadMore();
    };

    const onPointerUpOrCancel = (event: PointerEvent) => {
      const state = touchDragRef.current;
      if (!state.isPointerDown || state.pointerId !== event.pointerId) {
        return;
      }

      if (state.axis === "x") {
        const projectedX = clampX(xRef.current + state.velocityX * 220);
        xRef.current = projectedX;
        gsap.set(track, { x: projectedX });

        if (isMobileView) {
          snapToNearestCard(state.velocityX);
        } else {
          gsap.to(track, {
            x: projectedX,
            duration: 0.5,
            ease: "power3.out",
            overwrite: "auto",
            onUpdate: maybeLoadMore,
          });
          maybeLoadMore();
        }
      }

      if (state.moved) {
        suppressClickUntilRef.current = performance.now() + 250;
      }

      resetDragState();
    };

    viewport.addEventListener("pointerdown", onPointerDown, { passive: true });
    viewport.addEventListener("pointermove", onPointerMove, { passive: false });
    viewport.addEventListener("pointerup", onPointerUpOrCancel, { passive: true });
    viewport.addEventListener("pointercancel", onPointerUpOrCancel, { passive: true });

    return () => {
      viewport.removeEventListener("pointerdown", onPointerDown);
      viewport.removeEventListener("pointermove", onPointerMove);
      viewport.removeEventListener("pointerup", onPointerUpOrCancel);
      viewport.removeEventListener("pointercancel", onPointerUpOrCancel);
      resetDragState();
    };
  }, [clampX, isMobileView, maybeLoadMore, selectedImage, snapToNearestCard]);

  useEffect(() => {
    if (!selectedImage) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedImage(null);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedImage]);

  useEffect(() => {
    if (selectedImage) {
      setIsModalImageLoaded(false);
    }
  }, [selectedImage]);

  const modalImageWidth = selectedImage?.width ?? 16;
  const modalImageHeight = selectedImage?.height ?? 9;

  return (
    <div>
      <div
        ref={viewportRef}
        className="hide-scrollbar touch-pan-y relative overflow-hidden"
      >
        <div
          ref={trackRef}
          className="flex w-max gap-3 md:gap-6 will-change-transform"
          style={isMobileView ? { paddingInline: "max(calc(50% - 7.5rem), 0px)" } : undefined}
        >
          {images.length === 0 ? (
            <div className="min-w-full rounded-lg border border-dashed border-line-strong bg-background p-8 text-center text-sm text-muted">
              画像はまだありません。
            </div>
          ) : (
            images.map((image) => (
              <article
                key={image.id}
                data-carousel-card="true"
                className="group flex aspect-[27/25] w-60 shrink-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-colors duration-200 hover:border-line-strong md:w-72"
              >
                <button
                  type="button"
                  onClick={() => {
                    if (performance.now() < suppressClickUntilRef.current) {
                      return;
                    }
                    setSelectedImage(image);
                  }}
                  className="block w-full flex-1 cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-line-strong"
                >
                  <div className="relative h-full w-full overflow-hidden bg-background">
                    <Image
                      src={image.thumbnailUrl}
                      alt={image.alt || "gallery image"}
                      fill
                      sizes="(max-width: 768px) 240px, 288px"
                      className="object-cover transition duration-500 group-hover:scale-[1.025]"
                      unoptimized
                    />
                  </div>
                </button>
                <div className="flex h-10 items-center border-t border-line px-3 text-[11px] uppercase tracking-[0.12em] text-muted">
                  <span className="block w-full truncate">{image.alt || "No alt text"}</span>
                </div>
              </article>
            ))
          )}
        </div>

        {isLoading ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-foreground/70 animate-pulse"
          >
          </div>
        ) : null}
      </div>

      {errorMessage ? <p className="mt-3 text-sm text-red-600">{errorMessage}</p> : null}

      {selectedImage ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setSelectedImage(null)}
        >
          <div
            className="relative w-[min(92vw,1200px)] max-w-[92vw]"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedImage(null)}
              className="absolute right-0 top-0 -translate-y-[calc(100%+8px)] border border-line bg-surface px-3 py-1 text-[11px] uppercase tracking-[0.14em] text-foreground"
            >
              閉じる
            </button>
            <div
              className="relative mx-auto overflow-hidden rounded-md border border-line bg-[#0b0f17]"
              style={{
                aspectRatio: `${modalImageWidth} / ${modalImageHeight}`,
                maxHeight: "88vh",
              }}
            >
              <ModalImageLoader visible={!isModalImageLoaded} />
              <Image
                src={selectedImage.originalUrl}
                alt={selectedImage.alt || "gallery image"}
                fill
                sizes="(max-width: 768px) 92vw, 1200px"
                className={`object-contain object-center transition-opacity duration-300 ${isModalImageLoaded ? "opacity-100" : "opacity-0"}`}
                unoptimized
                priority
                onLoad={() => setIsModalImageLoaded(true)}
                onLoadingComplete={() => setIsModalImageLoaded(true)}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
