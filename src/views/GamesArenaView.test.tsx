import { describe, it, expect, vi, afterEach } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'

vi.mock('../context/AppContext', () => ({ useApp: () => ({ toast: vi.fn(), go: vi.fn() }) }))
import GamesArenaView from './GamesArenaView'
import WeekProgram from '../components/WeekProgram'

afterEach(() => { cleanup(); vi.useRealTimers(); localStorage.clear() })

describe('page Défi du jour', () => {
  it('affiche les deux manches du jour, ouvre les règles sans mention « s’ouvrira », puis lance le jeu', () => {
    vi.useFakeTimers()
    render(<GamesArenaView />)
    fireEvent.click(screen.getByRole('tab', { name: 'Jeudi' }))
    expect(screen.getByText('Dilemme sous haute tension')).toBeTruthy()
    expect(screen.getByText('Roue Action ou Vérité')).toBeTruthy()
    fireEvent.click(screen.getAllByText('Règles')[0])
    expect(screen.queryByText(/s’ouvrira/)).toBeNull()
    fireEvent.click(screen.getByLabelText('Fermer'))
    fireEvent.click(screen.getAllByText('Jouer')[0])
    fireEvent.click(screen.getByText('Je suis prêt(e) !'))
    expect(screen.getByRole('status').textContent).toContain('10') // 10 s pour se préparer
    expect(screen.getByRole('status').textContent).toContain('Préparez-vous')
    for (let i = 0; i < 14; i++) act(() => { vi.advanceTimersByTime(1000) })
    expect(screen.getByText(/5 millions/)).toBeTruthy() // première question du Dilemme
    expect(screen.getByRole('timer').getAttribute('aria-label')).toMatch(/^4[2-5] secondes restantes$/) // 45 s pour répondre
  })
  it('le programme de la semaine ne contient plus la mention d’ouverture et propose de jouer le jour', () => {
    render(<WeekProgram />)
    fireEvent.click(screen.getAllByText('Règles ›')[0])
    expect(screen.queryByText(/s’ouvrira/)).toBeNull()
    fireEvent.click(screen.getByText('J’ai compris'))
    expect(screen.getAllByText('▶ Jouer ce jour')).toHaveLength(5)
  })
})
