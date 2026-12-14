import React, { useState } from 'react'
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  GoogleAuthProvider,
} from 'firebase/auth'

const messages = {
  'auth/invalid-credential': 'Confira o e-mail e a senha.',
  'auth/wrong-password': 'Confira o e-mail e a senha.',
  'auth/user-not-found': 'Confira o e-mail e a senha.',
  'auth/email-already-in-use': 'Este e-mail já tem uma conta. Entre ou recupere sua senha.',
  'auth/invalid-email': 'Informe um endereço de e-mail válido.',
  'auth/weak-password': 'Escolha uma senha mais forte.',
  'auth/too-many-requests': 'Aguarde alguns minutos antes de tentar novamente.',
  'auth/popup-blocked': 'Permita janelas pop-up para entrar com o Google.',
  'auth/popup-closed-by-user': 'A janela de login foi fechada. Você pode tentar novamente.',
  'auth/network-request-failed': 'Confira sua conexão e tente novamente.',
  'auth/internal-error':
    'Não foi possível carregar o login. Confira sua conexão ou use e-mail e senha.',
  'auth/unauthorized-domain': 'O login com o Google não está configurado para este endereço.',
}
export function Access({ auth, pending, onLogin, busy, setBusy, persistent }) {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const register = mode === 'register'
  const reset = mode === 'reset'
  function change(next) {
    setMode(next)
    setNotice('')
    setError('')
  }
  async function submit(event, google = false) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (reset) {
        await sendPasswordResetEmail(auth, email.trim())
        change('login')
        setNotice(
          'Se houver uma conta com esse e-mail, você receberá um link para redefinir sua senha.',
        )
        return
      }
      const { user } = google
        ? await signInWithPopup(auth, new GoogleAuthProvider())
        : await (register ? createUserWithEmailAndPassword : signInWithEmailAndPassword)(
            auth,
            email.trim(),
            event.currentTarget.elements.password.value,
          )
      let message = ''
      if (register && !google) {
        try {
          await sendEmailVerification(user)
          message = 'Confira seu e-mail para verificar a conta.'
        } catch {
          message = 'Conta criada. Solicite o e-mail de verificação no seu perfil.'
        }
      }
      await onLogin(user, message)
    } catch (e) {
      setError(messages[e.code] || 'Não foi possível concluir o acesso. Tente novamente.')
    } finally {
      setBusy(false)
    }
  }
  if (auth === undefined) return <p role="status">Preparando o acesso…</p>
  if (!auth)
    return (
      <p role="alert">
        O login está indisponível neste ambiente. Você pode continuar editando sem fechar esta aba.
      </p>
    )
  return (
    <>
      <p>
        {reset
          ? 'Informe o e-mail da conta para receber o link de recuperação.'
          : pending
            ? persistent
              ? 'Entre para guardar o painel e a planilha na sua conta. Feche esta janela para voltar à edição.'
              : 'O painel e a planilha ficarão na sua conta até o servidor reiniciar. Feche esta janela para voltar à edição.'
            : 'Entre para acessar seus painéis salvos.'}
      </p>
      {!reset && (
        <>
          <button disabled={busy} className="outline googleLogin" onClick={(e) => submit(e, true)}>
            Continuar com Google
          </button>
          <div className="orEmail">ou use seu e-mail</div>
        </>
      )}
      <form onSubmit={submit} className="loginForm">
        <label>
          E-mail
          <input
            autoComplete="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {!reset && (
          <label>
            Senha
            <input
              key={mode}
              required
              type="password"
              name="password"
              minLength={register ? 6 : 1}
              autoComplete={register ? 'new-password' : 'current-password'}
              placeholder={register ? 'Pelo menos 6 caracteres' : ''}
            />
          </label>
        )}
        {mode === 'login' && (
          <button type="button" className="plain" disabled={busy} onClick={() => change('reset')}>
            Esqueci minha senha
          </button>
        )}
        {register && <small>Enviaremos um link para verificar seu e-mail.</small>}
        {error && (
          <span role="alert" className="error">
            {error}
          </span>
        )}
        {notice && <span role="status">{notice}</span>}
        <button className="primary" disabled={busy}>
          {busy ? 'Aguarde…' : reset ? 'Enviar link' : register ? 'Criar minha conta' : 'Entrar'}
        </button>
        <button
          type="button"
          className="plain"
          disabled={busy}
          onClick={() => change(mode === 'login' ? 'register' : 'login')}
        >
          {mode === 'login' ? 'Criar conta' : 'Voltar para o login'}
        </button>
      </form>
    </>
  )
}

export function VerifyEmail({ user }) {
  const [text, setText] = useState('')
  if (user.emailVerified) return <p>E-mail verificado</p>
  return (
    <>
      <p>{text || 'E-mail ainda não verificado.'}</p>
      <button
        className="outline"
        disabled={!!text}
        onClick={async () => {
          setText('Enviando…')
          try {
            await sendEmailVerification(user)
            setText('Link enviado. Confira seu e-mail.')
          } catch {
            setText('Aguarde antes de solicitar outro e-mail.')
          }
        }}
      >
        Reenviar verificação
      </button>
    </>
  )
}
