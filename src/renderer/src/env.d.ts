/// <reference types="vite/client" />

import type { JSX as ReactJSX } from 'react'

declare global {
  namespace JSX {
    type Element = ReactJSX.Element
    type ElementClass = ReactJSX.ElementClass
    type ElementAttributesProperty = ReactJSX.ElementAttributesProperty
    type ElementChildrenAttribute = ReactJSX.ElementChildrenAttribute
    type IntrinsicElements = ReactJSX.IntrinsicElements
    type IntrinsicAttributes = ReactJSX.IntrinsicAttributes
  }
}
