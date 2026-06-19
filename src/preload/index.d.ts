import { ConsultHubAPI } from '../shared/types'

declare global {
  interface Window {
    api: ConsultHubAPI
  }
}
