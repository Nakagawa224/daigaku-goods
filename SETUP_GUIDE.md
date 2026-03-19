# hokudai-calendar-gallery

大学カレンダー用の画像ギャラリーサイトを、**Next.js 最新版 (App Router)** + **Shopify Storefront API (Metaobject)** + **Vercel** で構築するためのセットアップ手順です。

## 目次

1. [前提](#前提)
2. [技術スタック](#技術スタック)
3. [Shopify側の準備](#shopify側の準備)
4. [Next.jsプロジェクト初期セットアップ](#nextjsプロジェクト初期セットアップ)
5. [環境変数設定](#環境変数設定)
6. [Shopify接続コード](#shopify接続コード)
7. [GraphQLクエリ](#graphqlクエリ)
8. [ルーティング実装方針](#ルーティング実装方針)
9. [無限スクロール実装方針](#無限スクロール実装方針)
10. [Vercelデプロイ手順](#vercelデプロイ手順)
11. [XserverでのサブドメインDNS設定](#xserverでのサブドメインdns設定)
12. [ハマりやすいポイント](#ハマりやすいポイント)
13. [参考リンク](#参考リンク)

## 前提

- Node.js `20.9+`（推奨: LTS）
- npm（または pnpm / yarn）
- Shopify ストア管理者権限
- Vercel アカウント
- Xserver で `example.com` のDNS管理が可能

## 技術スタック

- フロントエンド: Next.js 最新（2026-03-19時点: 16系、App Router）
- データソース: Shopify Storefront API（metaobject）
- ホスティング: Vercel
- ドメイン: `gallery.example.com`（サブドメイン）

## Shopify側の準備

### 1. メタオブジェクト定義

以下の2種類を用意する。

- `gallery_univ`
  - `univ`: single_line_text
  - `category_list`: list.metaobject_reference -> `gallery_category`
  - `display_order`: number_integer
  - `thumbnail`: file_reference
  - `is_active`: boolean
- `gallery_category`
  - `category`: single_line_text
  - `description`: multi_line_text
  - `images`: list.file_reference
  - `display_order`: number_integer

### 2. Storefront公開設定

- メタオブジェクト定義の `storefront access` を `PUBLIC_READ` にする
- Storefront API のスコープに `unauthenticated_read_metaobjects` を含める

### 3. Storefront Access Token作成

- Shopify管理画面で Storefront Access Token を発行し、後述の環境変数に設定する

## Next.jsプロジェクト初期セットアップ

```bash
npx create-next-app@latest hokudai-calendar-gallery
cd hokudai-calendar-gallery
npm run dev
```

`create-next-app@latest` の推奨設定は、TypeScript / ESLint / App Router / Turbopack / `@/*` エイリアスを含みます。

### Shopify CDN画像を許可（`next.config.mjs`）

```js
/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'cdn.shopify.com' }],
  },
}

export default nextConfig
```

## 環境変数設定

`.env.local` を作成:

```bash
SHOPIFY_STORE_DOMAIN=your-shop.myshopify.com
SHOPIFY_STOREFRONT_ACCESS_TOKEN=xxxxxxxxxxxxxxxx
SHOPIFY_STOREFRONT_API_VERSION=2026-01
```

## Shopify接続コード

`src/lib/shopify.ts`:

```ts
const endpoint = `https://${process.env.SHOPIFY_STORE_DOMAIN}/api/${process.env.SHOPIFY_STOREFRONT_API_VERSION}/graphql.json`

export async function storefrontFetch<T>(
  query: string,
  variables?: Record<string, unknown>
) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token":
        process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN!,
    },
    body: JSON.stringify({ query, variables }),
    next: { revalidate: 60 },
  })

  const json = await response.json()
  if (json.errors) throw new Error(JSON.stringify(json.errors))
  return json.data as T
}
```

## GraphQLクエリ

以下は Storefront API スキーマで検証済みのクエリ。

### 大学一覧取得（`gallery_univ`）

```graphql
query Universities($first: Int = 50, $after: String) {
  metaobjects(type: "gallery_univ", first: $first, after: $after, sortKey: "id") {
    pageInfo { hasNextPage endCursor }
    nodes {
      id
      handle
      univ: field(key: "univ") { value }
      isActive: field(key: "is_active") { value }
      displayOrder: field(key: "display_order") { value }
      thumbnail: field(key: "thumbnail") {
        reference {
          ... on MediaImage { image { url altText width height } }
          ... on GenericFile { url alt }
        }
      }
      categoryList: field(key: "category_list") {
        references(first: 50) {
          nodes {
            ... on Metaobject {
              id
              handle
              category: field(key: "category") { value }
              description: field(key: "description") { value }
              displayOrder: field(key: "display_order") { value }
            }
          }
        }
      }
    }
  }
}
```

### 大学詳細（handle指定）

```graphql
query UniversityByHandle($univHandle: String!) {
  metaobject(handle: { type: "gallery_univ", handle: $univHandle }) {
    id
    handle
    univ: field(key: "univ") { value }
    isActive: field(key: "is_active") { value }
    displayOrder: field(key: "display_order") { value }
    thumbnail: field(key: "thumbnail") {
      reference {
        ... on MediaImage { image { url altText width height } }
      }
    }
    categoryList: field(key: "category_list") {
      references(first: 50) {
        nodes {
          ... on Metaobject {
            id
            handle
            category: field(key: "category") { value }
            description: field(key: "description") { value }
            displayOrder: field(key: "display_order") { value }
          }
        }
      }
    }
  }
}
```

### カテゴリ画像取得（無限スクロール用）

```graphql
query CategoryImagesByHandle($categoryHandle: String!, $first: Int = 6, $after: String) {
  metaobject(handle: { type: "gallery_category", handle: $categoryHandle }) {
    id
    handle
    category: field(key: "category") { value }
    description: field(key: "description") { value }
    displayOrder: field(key: "display_order") { value }
    images: field(key: "images") {
      references(first: $first, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          ... on MediaImage {
            id
            image { url altText width height }
          }
          ... on GenericFile {
            id
            url
            alt
            previewImage { url altText }
          }
        }
      }
    }
  }
}
```

## ルーティング実装方針

要件に対応するURL設計:

- `/` -> 大学一覧
- `/[univHandle]` -> 大学ごとのカテゴリ一覧
- `/[univHandle]/[categoryHandle]` -> カテゴリ内の画像一覧

### `/`（大学一覧）

- `gallery_univ` を取得
- `is_active` が `false` の大学は表示しない
- `display_order` 昇順でソート

### `/[univHandle]`（カテゴリ一覧）

- `metaobject(handle: { type: "gallery_univ", handle: $univHandle })` を取得
- `is_active` が `false` の場合 `notFound()`
- `category_list` を `display_order` で並べ替え表示

### `/[univHandle]/[categoryHandle]`（画像一覧）

- 大学データから対象カテゴリの所属確認
- 初回画像をサーバーで取得・表示
- 以降はクライアント側で追加取得（無限スクロール）

## 無限スクロール実装方針

### API Route

- `src/app/api/category-images/route.ts` を作成
- クエリパラメータ: `categoryHandle`, `after`, `first`
- `CategoryImagesByHandle` を実行し、`nodes + pageInfo` を返却

### クライアント側

- `IntersectionObserver` で末尾要素を監視
- 画面下部到達時に `/api/category-images` を呼び出す
- `hasNextPage === false` で終了

## Vercelデプロイ手順

1. GitHub へ push
2. Vercelでリポジトリを Import
3. Environment Variables を設定
   - `SHOPIFY_STORE_DOMAIN`
   - `SHOPIFY_STOREFRONT_ACCESS_TOKEN`
   - `SHOPIFY_STOREFRONT_API_VERSION`
4. デプロイ実行
5. Project Settings -> Domains で `gallery.example.com` を追加

## XserverでのサブドメインDNS設定

1. XserverのDNSレコード設定画面を開く
2. `gallery` サブドメインに `CNAME` を追加
3. 値に Vercel が表示した CNAME（プロジェクト固有）を設定
4. 既存の `gallery` 用 A/CNAME レコードがあれば競合を解消
5. 反映後に Vercel 側で `Valid Configuration` になることを確認

確認コマンド例:

```bash
dig +short gallery.example.com
```

## ハマりやすいポイント

- `unauthenticated_read_metaobjects` が不足している
- metaobject definition の storefront access が `NONE` のまま
- `is_active` は GraphQL上では文字列で返るため、boolean変換を忘れる
- 画像は `MediaImage` と `GenericFile` の両方を考慮しておく
- `categoryHandle` が `univHandle` 配下に存在するか検証せず直接表示してしまう

## 参考リンク

- Next.js Installation（App Router / 最新）  
  https://nextjs.org/docs/app/getting-started/installation
- Next.js Environment Variables  
  https://nextjs.org/docs/app/guides/environment-variables
- Shopify Storefront API: Metaobject  
  https://shopify.dev/docs/api/storefront/latest/objects/Metaobject
- Shopify Storefront API: QueryRoot  
  https://shopify.dev/docs/api/storefront/latest/objects/QueryRoot
- Shopify Metaobjects 概要  
  https://shopify.dev/docs/apps/build/metaobjects
- Shopify API Access Scopes  
  https://shopify.dev/docs/api/usage/access-scopes
- Vercel Domains  
  https://vercel.com/docs/domains
- Xserver DNSレコード設定（サポート）  
  https://shop.xserver.ne.jp/support/manual/man_domain_dns_setting.php
