import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SearchPick } from '../pages/custom/FinanceHub.jsx';

const items = [
  { v: 'P1', l: 'BM CONFERENCE', top: true, s: 'CRDB BANK PLC' },
  { v: 'P2', l: 'CRDB SUPA CUP FINAL - 2026', top: false, s: 'CRDB BANK FOUNDATION' }];

describe('invoice project picker', () => {
  it('shows the chosen client\'s projects first, and typing finds a project of another client', () => {
    const onPick = vi.fn();
    render(<SearchPick value="" items={items} aria="Project" showAll onPick={onPick} onClear={() => {}} />);
    const box = screen.getByLabelText('Project');
    fireEvent.focus(box);
    expect(screen.getByText('BM CONFERENCE')).toBeTruthy();
    expect(screen.queryByText('CRDB SUPA CUP FINAL - 2026')).toBeNull();
    fireEvent.change(box, { target: { value: 'supa' } });
    fireEvent.click(screen.getByText('CRDB SUPA CUP FINAL - 2026'));
    expect(onPick).toHaveBeenCalledWith('P2');
  });
});
