import Image from "next/image";
import Link from "next/link";
import { getUniversities } from "@/lib/shopify/data";

export default async function Home() {
  let universities = [] as Awaited<ReturnType<typeof getUniversities>>;
  let hasError = false;

  try {
    universities = await getUniversities();
  } catch (error) {
    hasError = true;
    console.error("大学一覧の取得に失敗しました", error);
  }

  return (
    <main className="min-h-screen px-4 py-6 md:px-8 md:py-8">
      <div className="mx-auto w-full max-w-6xl">
        <div className="frame-surface rounded-2xl border border-line p-5 md:p-8">
          <header className="mb-8 border-b border-line pb-5 md:mb-10 md:pb-6">
            <p className="text-[11px] uppercase tracking-[0.28em] text-muted">
              HOKUDAI CALENDAR / ARCHIVE
            </p>
            <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <h1 className="text-3xl font-semibold text-foreground md:text-4xl">
                University Index
              </h1>
              <p className="max-w-xl text-xs leading-6 text-muted md:text-sm">
                大学を選ぶと、カテゴリ別に写真ギャラリーを閲覧できます。
              </p>
            </div>
          </header>

          {hasError ? (
            <div className="mb-6 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
              データ取得に失敗しました。環境変数とShopify設定を確認してください。
            </div>
          ) : null}

          {universities.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line-strong bg-surface px-6 py-12 text-center text-sm text-muted">
              表示できる大学がありません。
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {universities.map((university) => (
                <li key={university.id}>
                  <Link
                    href={`/${university.handle}`}
                    className="group block rounded-xl border border-line bg-surface p-3 transition duration-300"
                  >
                    <div className="relative h-44 overflow-hidden rounded-lg border border-line bg-background">
                      {university.thumbnailUrl ? (
                        <Image
                          src={university.thumbnailUrl}
                          alt={university.thumbnailAlt || university.name}
                          fill
                          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                          className="object-cover transition duration-500 group-hover:scale-[1.03]"
                          unoptimized
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs uppercase tracking-[0.2em] text-muted">
                          NO THUMBNAIL
                        </div>
                      )}
                    </div>

                    <div className="mt-3 overflow-hidden rounded-lg border border-line">
                      <div className="relative px-3 py-3">
                        <div className="pointer-events-none absolute inset-0 translate-y-full bg-black transition-transform duration-400 ease-out group-hover:translate-y-0" />
                        <div className="relative z-10">
                          <p className="text-[11px] uppercase tracking-[0.25em] text-muted transition-colors duration-300 group-hover:text-zinc-300">
                            University
                          </p>
                          <h2 className="mt-2 text-lg font-medium text-foreground transition-colors duration-300 group-hover:text-white">
                            {university.name || university.handle}
                          </h2>
                          <div className="mt-3 h-px bg-line transition-colors duration-300 group-hover:bg-zinc-500" />
                          <p className="mt-2 text-xs text-muted transition-colors duration-300 group-hover:text-zinc-300">
                            /{university.handle}
                          </p>
                        </div>
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}
