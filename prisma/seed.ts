import { PrismaClient, Role, PostStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...\n");

  // --------------------------------------------------------------------------
  // 1. Create the default site
  // --------------------------------------------------------------------------
  const site = await prisma.site.upsert({
    where: { slug: "default-site" },
    update: {},
    create: {
      name: "CMS Platform",
      slug: "default-site",
      domain: "localhost:3000",
      description:
        "A modern content management system built with Next.js and Prisma.",
      settings: {
        postsPerPage: 10,
        allowComments: true,
        moderateComments: true,
        dateFormat: "MMMM d, yyyy",
        timezone: "America/New_York",
      },
    },
  });
  console.log(`Created site: ${site.name} (${site.id})`);

  // --------------------------------------------------------------------------
  // 2. Create the admin user
  // --------------------------------------------------------------------------
  const passwordHash = await bcrypt.hash("password123", 12);

  const adminUser = await prisma.user.upsert({
    where: { email: "admin@cms.com" },
    update: {},
    create: {
      email: "admin@cms.com",
      name: "Admin User",
      passwordHash,
      bio: "Platform administrator and lead content creator.",
    },
  });
  console.log(`Created user: ${adminUser.name} (${adminUser.email})`);

  // --------------------------------------------------------------------------
  // 3. Assign admin role to the user for the default site
  // --------------------------------------------------------------------------
  await prisma.userRole.upsert({
    where: {
      userId_siteId_role: {
        userId: adminUser.id,
        siteId: site.id,
        role: Role.ADMIN,
      },
    },
    update: {},
    create: {
      userId: adminUser.id,
      siteId: site.id,
      role: Role.ADMIN,
    },
  });
  console.log(`Assigned ADMIN role to ${adminUser.name} on ${site.name}`);

  // --------------------------------------------------------------------------
  // 4. Create categories (with subcategories)
  // --------------------------------------------------------------------------
  const categoryTechnology = await prisma.category.upsert({
    where: { siteId_slug: { siteId: site.id, slug: "technology" } },
    update: {},
    create: {
      siteId: site.id,
      name: "Technology",
      slug: "technology",
      description: "Posts about software development, tools, and tech trends.",
      sortOrder: 0,
    },
  });

  const categoryDesign = await prisma.category.upsert({
    where: { siteId_slug: { siteId: site.id, slug: "design" } },
    update: {},
    create: {
      siteId: site.id,
      name: "Design",
      slug: "design",
      description: "UI/UX design, visual design, and design systems.",
      sortOrder: 1,
    },
  });

  const categoryBusiness = await prisma.category.upsert({
    where: { siteId_slug: { siteId: site.id, slug: "business" } },
    update: {},
    create: {
      siteId: site.id,
      name: "Business",
      slug: "business",
      description: "Business strategy, startups, and entrepreneurship.",
      sortOrder: 2,
    },
  });

  // Subcategories under Technology
  const categoryWebDev = await prisma.category.upsert({
    where: { siteId_slug: { siteId: site.id, slug: "web-development" } },
    update: {},
    create: {
      siteId: site.id,
      parentId: categoryTechnology.id,
      name: "Web Development",
      slug: "web-development",
      description: "Frontend and backend web development topics.",
      sortOrder: 0,
    },
  });

  const categoryDevOps = await prisma.category.upsert({
    where: { siteId_slug: { siteId: site.id, slug: "devops" } },
    update: {},
    create: {
      siteId: site.id,
      parentId: categoryTechnology.id,
      name: "DevOps",
      slug: "devops",
      description: "CI/CD, infrastructure, and deployment.",
      sortOrder: 1,
    },
  });

  // Subcategories under Design
  const categoryUIUX = await prisma.category.upsert({
    where: { siteId_slug: { siteId: site.id, slug: "ui-ux" } },
    update: {},
    create: {
      siteId: site.id,
      parentId: categoryDesign.id,
      name: "UI/UX",
      slug: "ui-ux",
      description: "User interface and user experience design.",
      sortOrder: 0,
    },
  });

  // Subcategories under Business
  const categoryStartups = await prisma.category.upsert({
    where: { siteId_slug: { siteId: site.id, slug: "startups" } },
    update: {},
    create: {
      siteId: site.id,
      parentId: categoryBusiness.id,
      name: "Startups",
      slug: "startups",
      description: "Startup culture, funding, and growth strategies.",
      sortOrder: 0,
    },
  });

  console.log(
    `Created ${7} categories: Technology (Web Development, DevOps), Design (UI/UX), Business (Startups)`
  );

  // --------------------------------------------------------------------------
  // 5. Create tags
  // --------------------------------------------------------------------------
  const tagNames = [
    { name: "Next.js", slug: "nextjs" },
    { name: "React", slug: "react" },
    { name: "TypeScript", slug: "typescript" },
    { name: "Prisma", slug: "prisma" },
    { name: "PostgreSQL", slug: "postgresql" },
    { name: "CSS", slug: "css" },
    { name: "Tailwind CSS", slug: "tailwind-css" },
    { name: "Node.js", slug: "nodejs" },
    { name: "Tutorial", slug: "tutorial" },
    { name: "Best Practices", slug: "best-practices" },
  ];

  const tags: Record<string, { id: string }> = {};
  for (const t of tagNames) {
    const tag = await prisma.tag.upsert({
      where: { siteId_slug: { siteId: site.id, slug: t.slug } },
      update: {},
      create: {
        siteId: site.id,
        name: t.name,
        slug: t.slug,
      },
    });
    tags[t.slug] = tag;
  }
  console.log(`Created ${tagNames.length} tags`);

  // --------------------------------------------------------------------------
  // 6. Create sample posts with block-editor-style JSON content
  // --------------------------------------------------------------------------

  // -- Post 1: Getting Started with Next.js
  const post1 = await prisma.post.upsert({
    where: { siteId_slug: { siteId: site.id, slug: "getting-started-with-nextjs" } },
    update: {},
    create: {
      siteId: site.id,
      authorId: adminUser.id,
      title: "Getting Started with Next.js 14",
      slug: "getting-started-with-nextjs",
      excerpt:
        "Learn how to build modern web applications with Next.js 14, the React framework for production.",
      content: {
        type: "doc",
        content: [
          {
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "Introduction" }],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Next.js 14 introduces the App Router, Server Components, and a host of improvements that make building React applications faster and more intuitive.",
              },
            ],
          },
          {
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "Setting Up Your Project" }],
          },
          {
            type: "codeBlock",
            attrs: { language: "bash" },
            content: [
              {
                type: "text",
                text: "npx create-next-app@latest my-app --typescript --tailwind --eslint\ncd my-app\nnpm run dev",
              },
            ],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "This command scaffolds a new Next.js project with TypeScript, Tailwind CSS, and ESLint pre-configured.",
              },
            ],
          },
          {
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "Understanding the App Router" }],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "The App Router uses a file-system based routing mechanism. Each folder represents a route segment, and a ",
              },
              {
                type: "text",
                marks: [{ type: "code" }],
                text: "page.tsx",
              },
              {
                type: "text",
                text: " file inside that folder defines the UI for that route.",
              },
            ],
          },
          {
            type: "bulletList",
            content: [
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      { type: "text", text: "Server Components by default" },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      { type: "text", text: "Nested layouts and templates" },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      { type: "text", text: "Built-in loading and error states" },
                    ],
                  },
                ],
              },
            ],
          },
          {
            type: "heading",
            attrs: { level: 2 },
            content: [{ type: "text", text: "Conclusion" }],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Next.js 14 is a major step forward for the React ecosystem. Start building today and experience the difference.",
              },
            ],
          },
        ],
      },
      status: PostStatus.PUBLISHED,
      publishedAt: new Date("2024-09-15T10:00:00Z"),
      readingTime: 5,
    },
  });

  // Assign tags and categories to post 1
  await prisma.postTag.createMany({
    data: [
      { postId: post1.id, tagId: tags["nextjs"].id },
      { postId: post1.id, tagId: tags["react"].id },
      { postId: post1.id, tagId: tags["typescript"].id },
      { postId: post1.id, tagId: tags["tutorial"].id },
    ],
    skipDuplicates: true,
  });

  await prisma.postCategory.createMany({
    data: [
      { postId: post1.id, categoryId: categoryWebDev.id },
      { postId: post1.id, categoryId: categoryTechnology.id },
    ],
    skipDuplicates: true,
  });

  // Post meta for SEO
  await prisma.postMeta.createMany({
    data: [
      {
        postId: post1.id,
        key: "og:title",
        value: "Getting Started with Next.js 14 - Complete Guide",
      },
      {
        postId: post1.id,
        key: "og:description",
        value:
          "A comprehensive guide to building web applications with Next.js 14.",
      },
      {
        postId: post1.id,
        key: "meta:keywords",
        value: "Next.js, React, TypeScript, web development, tutorial",
      },
    ],
    skipDuplicates: true,
  });

  console.log(`Created post: "${post1.title}"`);

  // -- Post 2: Building a Design System
  const post2 = await prisma.post.upsert({
    where: {
      siteId_slug: { siteId: site.id, slug: "building-a-design-system" },
    },
    update: {},
    create: {
      siteId: site.id,
      authorId: adminUser.id,
      title: "Building a Scalable Design System with Tailwind CSS",
      slug: "building-a-design-system",
      excerpt:
        "How to create a consistent, maintainable design system using Tailwind CSS and component libraries.",
      content: {
        type: "doc",
        content: [
          {
            type: "heading",
            attrs: { level: 2 },
            content: [
              { type: "text", text: "Why Design Systems Matter" },
            ],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "A design system is a collection of reusable components, guided by clear standards, that can be assembled to build any number of applications. It ensures consistency across your product.",
              },
            ],
          },
          {
            type: "heading",
            attrs: { level: 2 },
            content: [
              { type: "text", text: "Setting Up Tailwind CSS" },
            ],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Tailwind CSS provides utility-first CSS classes that make it easy to build custom designs without leaving your HTML. Combined with a component library approach, it becomes extremely powerful.",
              },
            ],
          },
          {
            type: "codeBlock",
            attrs: { language: "typescript" },
            content: [
              {
                type: "text",
                text: '// tailwind.config.ts\nimport type { Config } from "tailwindcss";\n\nconst config: Config = {\n  content: ["./src/**/*.{js,ts,jsx,tsx}"],\n  theme: {\n    extend: {\n      colors: {\n        brand: {\n          50: "#f0f9ff",\n          500: "#0ea5e9",\n          900: "#0c4a6e",\n        },\n      },\n    },\n  },\n  plugins: [],\n};\n\nexport default config;',
              },
            ],
          },
          {
            type: "heading",
            attrs: { level: 2 },
            content: [
              { type: "text", text: "Core Principles" },
            ],
          },
          {
            type: "orderedList",
            attrs: { start: 1 },
            content: [
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        marks: [{ type: "bold" }],
                        text: "Consistency",
                      },
                      {
                        type: "text",
                        text: " - Use design tokens for colors, spacing, and typography.",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        marks: [{ type: "bold" }],
                        text: "Composability",
                      },
                      {
                        type: "text",
                        text: " - Build small, reusable components that compose together.",
                      },
                    ],
                  },
                ],
              },
              {
                type: "listItem",
                content: [
                  {
                    type: "paragraph",
                    content: [
                      {
                        type: "text",
                        marks: [{ type: "bold" }],
                        text: "Documentation",
                      },
                      {
                        type: "text",
                        text: " - Every component should be documented with examples.",
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      status: PostStatus.PUBLISHED,
      publishedAt: new Date("2024-10-01T14:30:00Z"),
      readingTime: 8,
    },
  });

  await prisma.postTag.createMany({
    data: [
      { postId: post2.id, tagId: tags["css"].id },
      { postId: post2.id, tagId: tags["tailwind-css"].id },
      { postId: post2.id, tagId: tags["best-practices"].id },
    ],
    skipDuplicates: true,
  });

  await prisma.postCategory.createMany({
    data: [
      { postId: post2.id, categoryId: categoryDesign.id },
      { postId: post2.id, categoryId: categoryUIUX.id },
    ],
    skipDuplicates: true,
  });

  console.log(`Created post: "${post2.title}"`);

  // -- Post 3: Prisma & PostgreSQL (draft)
  const post3 = await prisma.post.upsert({
    where: {
      siteId_slug: {
        siteId: site.id,
        slug: "prisma-postgresql-complete-guide",
      },
    },
    update: {},
    create: {
      siteId: site.id,
      authorId: adminUser.id,
      title: "Prisma & PostgreSQL: The Complete Guide",
      slug: "prisma-postgresql-complete-guide",
      excerpt:
        "Everything you need to know about using Prisma ORM with PostgreSQL for type-safe database access.",
      content: {
        type: "doc",
        content: [
          {
            type: "heading",
            attrs: { level: 2 },
            content: [
              { type: "text", text: "What is Prisma?" },
            ],
          },
          {
            type: "paragraph",
            content: [
              {
                type: "text",
                text: "Prisma is a next-generation ORM for Node.js and TypeScript. It provides a declarative data modeling language, automated migrations, and a type-safe query builder.",
              },
            ],
          },
          {
            type: "heading",
            attrs: { level: 2 },
            content: [
              { type: "text", text: "Defining Your Schema" },
            ],
          },
          {
            type: "codeBlock",
            attrs: { language: "prisma" },
            content: [
              {
                type: "text",
                text: 'model User {\n  id    String  @id @default(cuid())\n  email String  @unique\n  name  String\n  posts Post[]\n}\n\nmodel Post {\n  id       String @id @default(cuid())\n  title    String\n  content  String\n  author   User   @relation(fields: [authorId], references: [id])\n  authorId String\n}',
              },
            ],
          },
          {
            type: "heading",
            attrs: { level: 2 },
            content: [
              { type: "text", text: "Querying with Prisma Client" },
            ],
          },
          {
            type: "codeBlock",
            attrs: { language: "typescript" },
            content: [
              {
                type: "text",
                text: "// Find all published posts with their authors\nconst posts = await prisma.post.findMany({\n  where: { status: 'PUBLISHED' },\n  include: { author: true },\n  orderBy: { publishedAt: 'desc' },\n});",
              },
            ],
          },
          {
            type: "blockquote",
            content: [
              {
                type: "paragraph",
                content: [
                  {
                    type: "text",
                    text: "Prisma generates TypeScript types from your schema, ensuring your database queries are always type-safe.",
                  },
                ],
              },
            ],
          },
        ],
      },
      status: PostStatus.DRAFT,
      readingTime: 12,
    },
  });

  await prisma.postTag.createMany({
    data: [
      { postId: post3.id, tagId: tags["prisma"].id },
      { postId: post3.id, tagId: tags["postgresql"].id },
      { postId: post3.id, tagId: tags["typescript"].id },
      { postId: post3.id, tagId: tags["tutorial"].id },
    ],
    skipDuplicates: true,
  });

  await prisma.postCategory.createMany({
    data: [
      { postId: post3.id, categoryId: categoryTechnology.id },
      { postId: post3.id, categoryId: categoryWebDev.id },
    ],
    skipDuplicates: true,
  });

  console.log(`Created post: "${post3.title}" (draft)`);

  // --------------------------------------------------------------------------
  // 7. Create a PostRevision for post 1
  // --------------------------------------------------------------------------
  await prisma.postRevision.upsert({
    where: {
      postId_revisionNumber: { postId: post1.id, revisionNumber: 1 },
    },
    update: {},
    create: {
      postId: post1.id,
      authorId: adminUser.id,
      title: post1.title,
      excerpt: post1.excerpt,
      content: post1.content as object,
      revisionNumber: 1,
    },
  });
  console.log(`Created revision 1 for "${post1.title}"`);

  // --------------------------------------------------------------------------
  // 8. Create SEOConfig for the default site
  // --------------------------------------------------------------------------
  await prisma.sEOConfig.upsert({
    where: { siteId: site.id },
    update: {},
    create: {
      siteId: site.id,
      defaultTitle: "CMS Platform - Modern Content Management",
      titleTemplate: "%s | CMS Platform",
      defaultDescription:
        "A modern, high-performance content management system built with Next.js, Prisma, and PostgreSQL.",
      robots: "index, follow",
      customHeadTags:
        '<meta name="theme-color" content="#0ea5e9" />\n<link rel="preconnect" href="https://fonts.googleapis.com" />',
    },
  });
  console.log(`Created SEO config for "${site.name}"`);

  // --------------------------------------------------------------------------
  // Done
  // --------------------------------------------------------------------------
  console.log("\nSeed completed successfully!");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error("Seed error:", e);
    await prisma.$disconnect();
    process.exit(1);
  });
