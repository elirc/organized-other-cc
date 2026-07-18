import { Node, mergeAttributes } from '@tiptap/core';

export interface PullQuoteOptions {
  HTMLAttributes: Record<string, unknown>;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    pullQuote: {
      setPullQuote: () => ReturnType;
      togglePullQuote: () => ReturnType;
      unsetPullQuote: () => ReturnType;
    };
  }
}

export const PullQuote = Node.create<PullQuoteOptions>({
  name: 'pullQuote',

  addOptions() {
    return {
      HTMLAttributes: {},
    };
  },

  group: 'block',

  content: 'inline*',

  defining: true,

  parseHTML() {
    return [
      {
        tag: 'div.pull-quote',
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, {
        class: 'pull-quote',
      }),
      0,
    ];
  },

  addCommands() {
    return {
      setPullQuote:
        () =>
        ({ commands }) => {
          return commands.setNode(this.name);
        },
      togglePullQuote:
        () =>
        ({ commands }) => {
          return commands.toggleNode(this.name, 'paragraph');
        },
      unsetPullQuote:
        () =>
        ({ commands }) => {
          return commands.setNode('paragraph');
        },
    };
  },

  addKeyboardShortcuts() {
    return {
      'Mod-Shift-q': () => this.editor.commands.togglePullQuote(),
    };
  },
});

export default PullQuote;
