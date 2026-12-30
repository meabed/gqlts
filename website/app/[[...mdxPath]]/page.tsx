import { generateStaticParamsFor, importPage } from 'nextra/pages';

import { useMDXComponents as getMDXComponents } from '../../mdx-components';

type PageProps = {
  params: Promise<{
    mdxPath?: string[];
  }>;
};

export const generateStaticParams = generateStaticParamsFor('mdxPath');

export async function generateMetadata(props: PageProps) {
  const { mdxPath } = await props.params;
  const { metadata } = await importPage(mdxPath);
  const path = mdxPath?.join('/') ?? '';
  return {
    ...metadata,
    title: path ? metadata.title : { absolute: metadata.title },
    alternates: {
      canonical: `/${path}`,
      // The playground has no Markdown version.
      ...(path !== 'playground' && { types: { 'text/markdown': `/${path || 'index'}.md` } }),
    },
  };
}

const { wrapper: Wrapper } = getMDXComponents();

export default async function Page(props: PageProps) {
  const params = await props.params;
  const { default: MDXContent, toc, metadata, sourceCode } = await importPage(params.mdxPath);

  return (
    <Wrapper toc={toc} metadata={metadata} sourceCode={sourceCode}>
      <MDXContent {...props} params={params} />
    </Wrapper>
  );
}
