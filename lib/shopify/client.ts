function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `環境変数 ${name} が不足しています。SHOPIFY_STORE_DOMAIN / SHOPIFY_STOREFRONT_API_VERSION / SHOPIFY_STOREFRONT_ACCESS_TOKEN を設定してください。`,
    );
  }
  return value;
}

const STORE_DOMAIN = requireEnv("SHOPIFY_STORE_DOMAIN");
const STOREFRONT_API_VERSION = requireEnv("SHOPIFY_STOREFRONT_API_VERSION");
const STOREFRONT_ACCESS_TOKEN = requireEnv("SHOPIFY_STOREFRONT_ACCESS_TOKEN");

const endpoint = `https://${STORE_DOMAIN}/api/${STOREFRONT_API_VERSION}/graphql.json`;

type GraphQLError = {
  message?: string;
};

type GraphQLResponse<T> = {
  data?: T;
  errors?: GraphQLError[];
};

export async function storefrontFetch<T>(
  query: string,
  variables?: Record<string, unknown>,
): Promise<T> {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": STOREFRONT_ACCESS_TOKEN,
    },
    body: JSON.stringify({ query, variables }),
    next: { revalidate: 60 },
  });

  if (!response.ok) {
    throw new Error(`Shopify APIエラー: ${response.status} ${response.statusText}`);
  }

  const json = (await response.json()) as GraphQLResponse<T>;

  if (json.errors && json.errors.length > 0) {
    const message = json.errors
      .map((error) => error.message ?? "Unknown GraphQL error")
      .join(", ");
    throw new Error(`Shopify GraphQLエラー: ${message}`);
  }

  if (!json.data) {
    throw new Error("Shopify APIレスポンスにdataが含まれていません。");
  }

  return json.data;
}
