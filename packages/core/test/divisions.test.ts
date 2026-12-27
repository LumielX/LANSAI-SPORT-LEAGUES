import { DEFAULT_POINTS_RULES, DIVISIONS, availableDivisions, availableSports, divisionsOf, parseSelection, selectDivision, toDivisionId } from '../src/index';

describe('sport visibility', () => {
  it('keeps only basketball and falls back from a saved futsal link', () => {
    const ids = availableDivisions(DIVISIONS.filter((d) => d.sport === 'basketball').reverse());
    expect(availableSports(ids)).toEqual(['basketball']);
    expect(selectDivision(ids, 'futsal-upper')).toBe('basketball-lower');
    expect(selectDivision(ids, 'basketball-women')).toBe('basketball-women');
  });

  it('hides all three basketball divisions together', () => {
    const ids = availableDivisions(DIVISIONS.filter((d) => d.sport === 'futsal'));
    expect(availableSports(ids)).toEqual(['futsal']);
    expect(selectDivision(ids, 'basketball-women')).toBe('futsal-lower');
  });

  it('shows no sport if both are hidden and restores the default order', () => {
    expect(selectDivision([], undefined)).toBeNull();
    expect(availableSports([])).toEqual([]);
    expect(availableSports(availableDivisions(DIVISIONS))).toEqual(['futsal', 'basketball']);
  });
});

describe('divisions', () => {
  it('lists divisions per sport in spec order', () => {
    expect(divisionsOf('futsal')).toEqual(['lower', 'upper']);
    expect(divisionsOf('basketball')).toEqual(['lower', 'upper', 'women']);
  });

  it('rejects futsal women', () => {
    expect(toDivisionId('futsal', 'women')).toBeNull();
    expect(toDivisionId('basketball', 'women')).toBe('basketball-women');
  });

  it('parses a valid selection', () => {
    expect(parseSelection('basketball', 'women')).toEqual({ sport: 'basketball', div: 'women', divisionId: 'basketball-women' });
  });

  it('falls back to first division when sport lacks it', () => {
    expect(parseSelection('futsal', 'women')).toEqual({ sport: 'futsal', div: 'lower', divisionId: 'futsal-lower' });
  });

  it('falls back to futsal lower for unknown input', () => {
    expect(parseSelection('golf', null)).toEqual({ sport: 'futsal', div: 'lower', divisionId: 'futsal-lower' });
    expect(parseSelection(undefined, undefined)).toEqual({ sport: 'futsal', div: 'lower', divisionId: 'futsal-lower' });
  });

  it('has default points rules from spec', () => {
    expect(DEFAULT_POINTS_RULES['futsal-upper']).toEqual({ win: 2, draw: 1, loss: 0 });
    expect(DEFAULT_POINTS_RULES['basketball-women']).toEqual({ win: 1, draw: null, loss: 0 });
  });

  it('has Thai labels', () => {
    expect(DIVISIONS.find((d) => d.id === 'basketball-women')?.label).toBe('หญิง');
    expect(DIVISIONS).toHaveLength(5);
  });
});
