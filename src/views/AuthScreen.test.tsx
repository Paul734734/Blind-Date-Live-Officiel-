import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const go = vi.fn(), toast = vi.fn()
vi.mock('../context/AppContext', () => ({ useApp: () => ({ go, toast, recovery: false }) }))
vi.mock('../services/supabase', () => ({ supabaseConfigured: true }))
const svc = vi.hoisted(() => ({ register: vi.fn(), login: vi.fn(), loginWithGoogle: vi.fn(), requestPasswordReset: vi.fn(), setNewPassword: vi.fn() }))
vi.mock('../services/authService', async (orig) => ({ ...(await orig<typeof import('../services/authService')>()), ...svc }))
import AuthScreen from './AuthScreen'

beforeEach(() => { Object.values(svc).forEach((f) => f.mockReset()); go.mockReset(); toast.mockReset() })
afterEach(cleanup)
const fill = (label: string, v: string) => fireEvent.change(screen.getByLabelText(label), { target: { value: v } })

describe('écran de connexion Supabase', () => {
  it('« Continuer avec Google » lance la connexion Google', async () => {
    svc.loginWithGoogle.mockResolvedValue(undefined)
    render(<AuthScreen />)
    fireEvent.click(screen.getByText('Continuer avec Google'))
    await waitFor(() => expect(svc.loginWithGoogle).toHaveBeenCalledTimes(1))
  })
  it('connexion email : valide puis ouvre le tableau de bord ; erreur affichée sinon', async () => {
    render(<AuthScreen />)
    fireEvent.click(screen.getByText('Se connecter')); expect(await screen.findByText('Adresse email invalide.')).toBeTruthy(); expect(svc.login).not.toHaveBeenCalled()
    svc.login.mockRejectedValueOnce(new Error('Email ou mot de passe incorrect.'))
    fill('Email', 'a@b.cm'); fill('Mot de passe', 'secret123'); fireEvent.click(screen.getByText('Se connecter'))
    expect(await screen.findByText('Email ou mot de passe incorrect.')).toBeTruthy()
    svc.login.mockResolvedValueOnce(undefined); fireEvent.click(screen.getByText('Se connecter'))
    await waitFor(() => expect(go).toHaveBeenCalledWith('dashboard'))
  })
  it('inscription : mot de passe contrôlé, puis écran « vérifiez vos emails » quand Supabase demande la confirmation', async () => {
    render(<AuthScreen />)
    fireEvent.click(screen.getByText('Créer un compte'))
    fill('Email', 'nouveau@b.cm'); fill('Mot de passe', 'court'); fill('Confirmer le mot de passe', 'court')
    fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte' })); expect(await screen.findByText(/8 caractères minimum/)).toBeTruthy()
    fill('Mot de passe', 'motdepasse1'); fill('Confirmer le mot de passe', 'motdepasse1')
    svc.register.mockResolvedValue({ needsConfirmation: true })
    fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }))
    expect(await screen.findByText('Vérifiez vos emails')).toBeTruthy(); expect(screen.getByText('nouveau@b.cm')).toBeTruthy(); expect(go).not.toHaveBeenCalled()
  })
  it('inscription sans confirmation requise : passe directement à l’onboarding', async () => {
    svc.register.mockResolvedValue({ needsConfirmation: false })
    render(<AuthScreen />)
    fireEvent.click(screen.getByText('Créer un compte')); fill('Email', 'x@b.cm'); fill('Mot de passe', 'motdepasse1'); fill('Confirmer le mot de passe', 'motdepasse1')
    fireEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }))
    await waitFor(() => expect(go).toHaveBeenCalledWith('onboarding'))
  })
  it('mot de passe oublié : envoie le lien par email (plus de réinitialisation locale)', async () => {
    svc.requestPasswordReset.mockResolvedValue(undefined)
    render(<AuthScreen />)
    fireEvent.click(screen.getByText('Mot de passe oublié')); expect(screen.queryByLabelText('Mot de passe')).toBeNull()
    fill('Email', 'a@b.cm'); fireEvent.click(screen.getByText('Envoyer le lien'))
    expect(await screen.findByText('Email envoyé')).toBeTruthy(); expect(svc.requestPasswordReset).toHaveBeenCalledWith('a@b.cm')
  })
})
