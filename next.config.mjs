/** @type {import('next').NextConfig} */
const config = {
  output: 'export',
  devIndicators: false,
  poweredByHeader: false,
  experimental: { optimizePackageImports: ['@phosphor-icons/react'] },
}
export default config
