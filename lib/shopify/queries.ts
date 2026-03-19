export const UNIVERSITIES_QUERY = /* GraphQL */ `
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
          __typename
          ... on MediaImage {
            image {
              thumbnailUrl: url(transform: { maxWidth: 640, maxHeight: 360 })
              originalUrl: url
              altText
              width
              height
            }
          }
          ... on GenericFile {
            url
            alt
            previewImage {
              thumbnailUrl: url(transform: { maxWidth: 640, maxHeight: 360 })
              originalUrl: url
              altText
              width
              height
            }
          }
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
              images: field(key: "images") { value }
            }
          }
        }
      }
    }
  }
}
  ` as const;

export const UNIVERSITY_BY_HANDLE_QUERY = /* GraphQL */ `
query UniversityByHandle($univHandle: String!) {
  metaobject(handle: { type: "gallery_univ", handle: $univHandle }) {
    id
    handle
    univ: field(key: "univ") { value }
    isActive: field(key: "is_active") { value }
    displayOrder: field(key: "display_order") { value }
    thumbnail: field(key: "thumbnail") {
      reference {
        __typename
        ... on MediaImage {
          image {
            thumbnailUrl: url(transform: { maxWidth: 640, maxHeight: 360 })
            originalUrl: url
            altText
            width
            height
          }
        }
        ... on GenericFile {
          url
          alt
          previewImage {
            thumbnailUrl: url(transform: { maxWidth: 640, maxHeight: 360 })
            originalUrl: url
            altText
            width
            height
          }
        }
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
            images: field(key: "images") { value }
          }
        }
      }
    }
  }
}
  ` as const;

export const CATEGORY_IMAGES_BY_ID_QUERY = /* GraphQL */ `
query CategoryImagesById($categoryId: ID!, $first: Int = 6, $after: String) {
  node(id: $categoryId) {
    ... on Metaobject {
      id
      handle
      category: field(key: "category") { value }
      description: field(key: "description") { value }
      displayOrder: field(key: "display_order") { value }
      images: field(key: "images") {
        value
        references(first: $first, after: $after) {
          pageInfo { hasNextPage endCursor }
          nodes {
            ... on MediaImage {
              __typename
              id
              image {
                thumbnailUrl: url(transform: { maxWidth: 480, maxHeight: 320 })
                originalUrl: url
                altText
                width
                height
              }
            }
            ... on GenericFile {
              __typename
              id
              url
              alt
              previewImage {
                thumbnailUrl: url(transform: { maxWidth: 480, maxHeight: 320 })
                originalUrl: url
                altText
                width
                height
              }
            }
          }
        }
      }
    }
  }
}
  ` as const;
