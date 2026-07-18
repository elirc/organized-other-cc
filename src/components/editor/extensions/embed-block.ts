import { Node, mergeAttributes } from '@tiptap/core';

export interface EmbedBlockOptions {
  HTMLAttributes: Record<string, unknown>;
}

export type EmbedType = 'youtube' | 'twitter' | 'generic';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    embedBlock: {
      setEmbedBlock: (options: { src: string; type?: EmbedType }) => ReturnType;
    };
  }
}

export const EmbedBlock = Node.create<EmbedBlockOptions>({
  name: 'embedBlock',

  addOptions() {
    return {
      HTMLAttributes: {},
    };
  },

  group: 'block',

  atom: true,

  draggable: true,

  addAttributes() {
    return {
      src: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-src'),
        renderHTML: (attributes) => {
          if (!attributes.src) {
            return {};
          }
          return { 'data-src': attributes.src };
        },
      },
      type: {
        default: 'generic' as EmbedType,
        parseHTML: (element) => element.getAttribute('data-type') as EmbedType,
        renderHTML: (attributes) => {
          return { 'data-type': attributes.type };
        },
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-embed-block]',
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const { src, type } = HTMLAttributes as { src: string; type: EmbedType };

    if (type === 'youtube' || type === 'generic') {
      return [
        'div',
        mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
          'data-embed-block': '',
          class: 'embed-block',
        }),
        [
          'iframe',
          {
            src,
            frameborder: '0',
            allowfullscreen: 'true',
            style: 'width: 100%; aspect-ratio: 16/9; border: none;',
          },
        ],
      ];
    }

    if (type === 'twitter') {
      return [
        'div',
        mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
          'data-embed-block': '',
          class: 'embed-block embed-block--twitter',
        }),
        [
          'blockquote',
          { class: 'twitter-tweet' },
          ['a', { href: src }, src],
        ],
      ];
    }

    return [
      'div',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        'data-embed-block': '',
        class: 'embed-block',
      }),
      ['a', { href: src, target: '_blank', rel: 'noopener noreferrer' }, src],
    ];
  },

  addCommands() {
    return {
      setEmbedBlock:
        (options) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: {
              src: options.src,
              type: options.type || 'generic',
            },
          });
        },
    };
  },
});

export default EmbedBlock;
