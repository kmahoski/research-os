import next from 'eslint-config-next/core-web-vitals'
import ts from 'eslint-config-next/typescript'
const config = [
  ...next,
  ...ts,
  {
    rules: {
      'react-hooks/set-state-in-effect': 'off',
      '@next/next/no-img-element': 'off',
    },
  },
]
export default config
