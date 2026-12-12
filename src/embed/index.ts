import { RewrapStory } from './RewrapStory';

if (!customElements.get('rewrap-story')) customElements.define('rewrap-story', RewrapStory);

declare global {
  interface HTMLElementTagNameMap {
    'rewrap-story': RewrapStory;
  }
}
