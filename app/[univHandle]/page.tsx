import Link from "next/link";
import { notFound } from "next/navigation";
import CategoryCarousel from "@/app/[univHandle]/category-carousel";
import {
  getCategoryImagesById,
  getUniversityByHandle,
  INITIAL_IMAGE_COUNT,
} from "@/lib/shopify/data";

type UniversityPageProps = {
  params: Promise<{ univHandle: string }>;
};

export default async function UniversityPage({ params }: UniversityPageProps) {
  const { univHandle } = await params;
  const university = await getUniversityByHandle(univHandle);

  if (!university || !university.isActive) {
    notFound();
  }

  const categoriesWithInitialImages = await Promise.all(
    university.categories.map(async (category) => {
      try {
        const initial = await getCategoryImagesById(category.id, {
          first: INITIAL_IMAGE_COUNT,
        });

        return {
          category,
          initialImages: initial.images,
          initialPageInfo: initial.pageInfo,
          initialError: null as string | null,
        };
      } catch (error) {
        console.error(`カテゴリ画像の初期取得に失敗しました: ${category.handle}`, error);
        const message =
          error instanceof Error
            ? error.message
            : "カテゴリ画像の初期取得に失敗しました。";
        return {
          category,
          initialImages: [],
          initialPageInfo: {
            hasNextPage: false,
            endCursor: null,
          },
          initialError: message,
        };
      }
    }),
  );

  return (
    <main className="min-h-screen px-4 py-6 md:px-8 md:py-8">
      <div className="mx-auto w-full max-w-6xl space-y-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-muted transition hover:text-foreground"
        >
          ← Back to Index
        </Link>

        <section className="frame-surface rounded-2xl border border-line p-5 md:p-8">
          <header className="border-b border-line pb-5 md:pb-6">
            <p className="text-[11px] uppercase tracking-[0.28em] text-muted">
              UNIVERSITY DETAIL
            </p>
            <h1 className="mt-3 text-3xl font-semibold text-foreground md:text-4xl">
              {university.name || university.handle}
            </h1>
            <p className="mt-3 max-w-3xl text-xs leading-6 text-muted md:text-sm">
              カテゴリーをマウスホイールで横移動できます。クリックすると原寸で詳細表示されます。
            </p>
          </header>

          {categoriesWithInitialImages.length === 0 ? (
            <section className="mt-6 rounded-xl border border-dashed border-line-strong px-5 py-10 text-center text-sm text-muted">
              カテゴリーがありません。
            </section>
          ) : (
            <div className="mt-6 space-y-5">
              {categoriesWithInitialImages.map(
                ({ category, initialImages, initialPageInfo, initialError }) => (
                  <section
                    key={category.id}
                    className="rounded-xl border border-line bg-surface p-4 md:p-5"
                  >
                    <div className="mb-4 border-b border-line pb-3">
                      <p className="text-[11px] uppercase tracking-[0.24em] text-muted">
                        Category
                      </p>
                      <div className="mt-2 flex items-end justify-between gap-3">
                        <h2 className="text-xl font-medium text-foreground">
                          {category.name || category.handle}
                        </h2>
                        <p className="shrink-0 text-[11px] uppercase tracking-[0.16em] text-muted">
                          {category.imageCount} {category.imageCount === 1 ? "Photo" : "Photos"}
                        </p>
                      </div>
                      {category.description ? (
                        <p className="mt-2 text-xs leading-6 text-muted md:text-sm">
                          {category.description}
                        </p>
                      ) : null}
                    </div>

                    <CategoryCarousel
                      categoryId={category.id}
                      initialImages={initialImages}
                      initialPageInfo={initialPageInfo}
                      initialError={initialError}
                    />
                  </section>
                ),
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
