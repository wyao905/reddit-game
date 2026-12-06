import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { VaultView } from '../shared/api.js';
import { VaultScreen } from './vault.js';

const vault: VaultView = {
  unlocked: true, capacity: 300, vaultRevision: 0, equipmentRevision: 0,
  inventory: [], items: [{
    instanceId: 'stored-sword', definitionId: 'wooden-short-sword', name: 'Wooden Short Sword',
    description: 'A training sword', rarity: 'common', itemLevel: 1,
    themeTags: [], allowedSlots: ['mainHand'], bonuses: {}, skills: [],
  }],
};

describe('Vault screen', () => {
  it('shows storage capacity and a transferable item once built', () => {
    const html = renderToStaticMarkup(<VaultScreen vault={vault} loading={false}
      onWithdraw={() => {}} onBack={() => {}} />);
    expect(html).toContain('1/300');
    expect(html).toContain('Withdraw Wooden Short Sword');
  });

  it('shows the building requirement while locked', () => {
    const html = renderToStaticMarkup(<VaultScreen vault={{ ...vault, unlocked: false }} loading={false}
      onWithdraw={() => {}} onBack={() => {}} />);
    expect(html).toContain('Build the Vault');
    expect(html).not.toContain('Withdraw Wooden Short Sword');
  });
});
