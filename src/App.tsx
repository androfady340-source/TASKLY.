import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  ArrowDown, ArrowUp, CalendarDays, Check, CheckCheck, ChevronDown, Circle, CircleCheck,
  ClipboardList, Clock3, Command, LogOut, Moon, MoreHorizontal, Plus, Search, Settings2,
  Sparkles, Sun, Target, Trash2, X, Zap,
} from 'lucide-react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'

type Task = {
  id: string
  user_id: string
  title: string
  description: string
  due_date: string | null
  priority: 'low' | 'medium' | 'high'
  completed: boolean
  created_at: string
}
type Filter = 'all' | 'today' | 'upcoming' | 'completed'

const today = () => new Date().toLocaleDateString('en-CA')
const prettyDate = (value: string) => new Date(value + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup')
  const [authName, setAuthName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authNotice, setAuthNotice] = useState('')
  const [tasks, setTasks] = useState<Task[]>([])
  const [loadingTasks, setLoadingTasks] = useState(false)
  const [filter, setFilter] = useState<Filter>('today')
  const [query, setQuery] = useState('')
  const [showComposer, setShowComposer] = useState(false)
  const [editing, setEditing] = useState<Task | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState(today())
  const [priority, setPriority] = useState<Task['priority']>('medium')
  const [savingTask, setSavingTask] = useState(false)
  const [taskError, setTaskError] = useState('')
  const [menuTask, setMenuTask] = useState<string | null>(null)
  const [theme, setTheme] = useState<'dark' | 'light'>(() => (localStorage.getItem('taskly-theme') as 'dark' | 'light') || 'dark')

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('taskly-theme', theme)
  }, [theme])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setAuthReady(true)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setAuthReady(true)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  const loadTasks = useCallback(async () => {
    if (!session?.user) return
    setLoadingTasks(true)
    const { data, error } = await supabase.from('tasks').select('*').order('created_at', { ascending: false })
    if (error) setTaskError(error.message)
    else setTasks((data ?? []) as Task[])
    setLoadingTasks(false)
  }, [session?.user?.id])

  useEffect(() => { if (session?.user) void loadTasks(); else setTasks([]) }, [session?.user?.id, loadTasks])

  const completedCount = tasks.filter(t => t.completed).length
  const activeCount = tasks.length - completedCount
  const todayCount = tasks.filter(t => !t.completed && t.due_date === today()).length
  const visibleTasks = useMemo(() => tasks.filter(task => {
    const matchesQuery = (task.title + ' ' + task.description).toLowerCase().includes(query.toLowerCase())
    if (!matchesQuery) return false
    if (filter === 'today') return !task.completed && task.due_date === today()
    if (filter === 'upcoming') return !task.completed && (!task.due_date || task.due_date > today())
    if (filter === 'completed') return task.completed
    return true
  }).sort((a, b) => {
    if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed)
    const rank = { high: 0, medium: 1, low: 2 }
    return rank[a.priority] - rank[b.priority]
  }), [tasks, filter, query])

  async function handleAuth(event: FormEvent) {
    event.preventDefault()
    setAuthError('')
    setAuthNotice('')
    setAuthBusy(true)
    try {
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: authName.trim() } },
        })
        if (error) throw error
        if (!data.session) setAuthNotice('Account created. Check your email to confirm your address, then sign in.')
        else setAuthNotice('Your account is ready.')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
      }
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Something went wrong. Please try again.')
    } finally { setAuthBusy(false) }
  }

  function openNewTask() {
    setEditing(null); setTitle(''); setDescription(''); setDueDate(today()); setPriority('medium')
    setTaskError(''); setShowComposer(true)
  }
  function openEditTask(task: Task) {
    setEditing(task); setTitle(task.title); setDescription(task.description || '')
    setDueDate(task.due_date || ''); setPriority(task.priority); setTaskError(''); setShowComposer(true); setMenuTask(null)
  }
  async function saveTask(event: FormEvent) {
    event.preventDefault()
    if (!session?.user || !title.trim()) return
    setSavingTask(true); setTaskError('')
    const payload = { title: title.trim(), description: description.trim(), due_date: dueDate || null, priority, updated_at: new Date().toISOString() }
    const result = editing
      ? await supabase.from('tasks').update(payload).eq('id', editing.id).select().single()
      : await supabase.from('tasks').insert({ ...payload, user_id: session.user.id }).select().single()
    if (result.error) setTaskError(result.error.message)
    else {
      if (editing) setTasks(current => current.map(t => t.id === editing.id ? result.data as Task : t))
      else setTasks(current => [result.data as Task, ...current])
      setShowComposer(false)
    }
    setSavingTask(false)
  }
  async function toggleTask(task: Task) {
    const { data, error } = await supabase.from('tasks').update({ completed: !task.completed, updated_at: new Date().toISOString() }).eq('id', task.id).select().single()
    if (!error && data) setTasks(current => current.map(t => t.id === task.id ? data as Task : t))
    else if (error) setTaskError(error.message)
  }
  async function deleteTask(task: Task) {
    const { error } = await supabase.from('tasks').delete().eq('id', task.id)
    if (!error) setTasks(current => current.filter(t => t.id !== task.id))
    else setTaskError(error.message)
    setMenuTask(null)
  }
  async function signOut() { await supabase.auth.signOut() }

  if (!authReady) return <div className="boot-screen"><div className="brand-mark"><CheckCheck size={25}/></div><span>TASKLY</span></div>
  if (!session?.user) return (
    <main className="auth-shell">
      <div className="auth-art">
        <div className="auth-top"><div className="brand"><span className="brand-mark"><CheckCheck size={21}/></span><span>TASKLY</span></div><span className="eyebrow">YOUR SPACE. YOUR PACE.</span></div>
        <div className="art-copy"><span className="eyebrow accent">A LITTLE MORE CLARITY</span><h1>Make room for<br/><em>what matters.</em></h1><p>One clear list. A calmer mind. Your day, back in your hands.</p></div>
        <div className="orbit-art"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orbit-core"><CheckCheck size={34}/></div><span className="orbit-tag tag-one">Focus</span><span className="orbit-tag tag-two">Progress</span><span className="orbit-tag tag-three">Balance</span></div>
        <div className="auth-foot"><span>BUILT FOR YOUR EVERYDAY</span><span>© 2026 TASKLY</span></div>
      </div>
      <section className="auth-panel">
        <div className="auth-mobile-brand"><div className="brand"><span className="brand-mark"><CheckCheck size={21}/></span><span>TASKLY</span></div></div>
        <div className="auth-card">
          <div className="auth-heading"><span className="eyebrow">WELCOME {authMode === 'signup' ? 'ABOARD' : 'BACK'}</span><h2>{authMode === 'signup' ? 'Create your space' : 'Good to see you'}</h2><p>{authMode === 'signup' ? 'Start with a fresh page. Your tasks will be here whenever you return.' : 'Sign in to pick up right where you left off.'}</p></div>
          <div className="auth-switch"><button className={authMode === 'signup' ? 'selected' : ''} onClick={() => {setAuthMode('signup');setAuthError('');setAuthNotice('')}}>Create account</button><button className={authMode === 'login' ? 'selected' : ''} onClick={() => {setAuthMode('login');setAuthError('');setAuthNotice('')}}>Sign in</button></div>
          <form onSubmit={handleAuth} className="auth-form">
            {authMode === 'signup' && <label>Your name<input value={authName} onChange={e => setAuthName(e.target.value)} placeholder="How should we call you?" autoComplete="name" required/></label>}
            <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required/></label>
            <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} minLength={6} required/></label>
            {authError && <div className="notice error">{authError}</div>}
            {authNotice && <div className="notice success">{authNotice}</div>}
            <button className="primary-btn auth-submit" disabled={authBusy}>{authBusy ? <span className="spinner"/> : authMode === 'signup' ? 'Create my account' : 'Sign in'}<span>↗</span></button>
          </form>
          <p className="auth-privacy"><span><Check size={13}/></span> Your tasks are private and securely saved to your account.</p>
        </div>
        <button className="auth-theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle theme">{theme === 'dark' ? <Sun size={17}/> : <Moon size={17}/>}</button>
      </section>
    </main>
  )

  const name = (session.user.user_metadata?.full_name as string | undefined)?.split(' ')[0] || session.user.email?.split('@')[0] || 'there'
  const filters: { id: Filter; label: string; icon: typeof Target; count?: number }[] = [
    { id: 'today', label: 'Today', icon: Target, count: todayCount },
    { id: 'upcoming', label: 'Upcoming', icon: CalendarDays },
    { id: 'all', label: 'All tasks', icon: ClipboardList, count: activeCount },
    { id: 'completed', label: 'Completed', icon: CircleCheck, count: completedCount },
  ]

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark"><CheckCheck size={21}/></span><span>TASKLY</span></div>
        <div className="side-label">WORKSPACE</div>
        <nav className="side-nav">{filters.map(item => {
          const Icon = item.icon
          return <button key={item.id} className={filter === item.id ? 'nav-item active' : 'nav-item'} onClick={() => setFilter(item.id)}><Icon size={18}/><span>{item.label}</span>{item.count !== undefined && <small>{item.count}</small>}</button>
        })}</nav>
        <div className="sidebar-bottom">
          <div className="focus-card"><div className="focus-icon"><Sparkles size={16}/></div><strong>Small steps add up.</strong><p>Keep showing up. Progress will follow.</p><div className="focus-line"><span style={{width: tasks.length ? Math.round(completedCount / tasks.length * 100) + '%' : '0%'}}/></div><small>{tasks.length ? Math.round(completedCount / tasks.length * 100) : 0}% completed</small></div>
          <div className="profile-row"><div className="avatar">{name.slice(0,1).toUpperCase()}</div><div className="profile-info"><strong>{name}</strong><span>Personal workspace</span></div><button className="icon-btn" onClick={signOut} title="Sign out"><LogOut size={17}/></button></div>
        </div>
      </aside>
      <section className="main-area">
        <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <strong>{filters.find(f => f.id === filter)?.label}</strong></div><div className="top-actions"><div className="search-box"><Search size={16}/><input placeholder="Search tasks..." value={query} onChange={e => setQuery(e.target.value)}/><kbd>⌘ K</kbd></div><button className="icon-btn theme-toggle" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} title="Toggle theme">{theme === 'dark' ? <Sun size={18}/> : <Moon size={18}/>}</button><button className="new-task-btn" onClick={openNewTask}><Plus size={17}/> New task</button></div></header>
        <div className="content-wrap">
          <div className="welcome-row"><div><div className="eyebrow">{new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'}).toUpperCase()}</div><h1>{greeting()}, {name}<span className="wave">✳</span></h1><p>Let's make today count. One task at a time.</p></div><div className="daily-mark"><Zap size={17}/><span>YOUR DAILY SPACE</span></div></div>
          <div className="stats-grid">
            <div className="stat-card"><div className="stat-top"><span>Open tasks</span><span className="stat-icon"><ClipboardList size={17}/></span></div><strong>{activeCount}</strong><small>Ready when you are</small></div>
            <div className="stat-card"><div className="stat-top"><span>Due today</span><span className="stat-icon amber"><Clock3 size={17}/></span></div><strong>{todayCount}</strong><small>Keep your focus here</small></div>
            <div className="stat-card"><div className="stat-top"><span>Completed</span><span className="stat-icon green"><CheckCheck size={17}/></span></div><strong>{completedCount}</strong><small>Every bit of progress counts</small></div>
            <div className="stat-card progress-stat"><div className="stat-top"><span>Overall progress</span><span className="stat-icon violet"><Target size={17}/></span></div><strong>{tasks.length ? Math.round(completedCount / tasks.length * 100) : 0}<small className="percent">%</small></strong><div className="progress-track"><span style={{width: tasks.length ? (completedCount / tasks.length * 100) + '%' : '0%'}}/></div></div>
          </div>
          <div className="task-section">
            <div className="section-heading"><div><span className="eyebrow">YOUR LIST</span><h2>{filters.find(f => f.id === filter)?.label}<span className="heading-count">{visibleTasks.length}</span></h2></div><button className="subtle-btn" onClick={openNewTask}><Plus size={16}/> Add task</button></div>
            {taskError && <div className="notice error task-notice">{taskError}<button onClick={() => setTaskError('')}><X size={14}/></button></div>}
            {loadingTasks ? <div className="loading-state"><span className="spinner"/> Loading your tasks...</div> : visibleTasks.length ? <div className="task-list">{visibleTasks.map(task => <article className={task.completed ? 'task-row is-complete' : 'task-row'} key={task.id}>
              <button className="task-check" onClick={() => void toggleTask(task)} aria-label={task.completed ? 'Mark as active' : 'Mark as complete'}>{task.completed ? <Check size={15}/> : <span/>}</button>
              <div className="task-main"><button className="task-title" onClick={() => openEditTask(task)}>{task.title}</button>{task.description && <p>{task.description}</p>}<div className="task-meta">{task.due_date && <span className={task.due_date < today() && !task.completed ? 'due overdue' : 'due'}><CalendarDays size={13}/>{prettyDate(task.due_date)}</span>}<span className={'priority priority-' + task.priority}><i/>{task.priority} priority</span></div></div>
              <div className="task-actions"><button className="icon-btn" onClick={() => openEditTask(task)} title="Edit task"><Settings2 size={16}/></button><div className="menu-wrap"><button className="icon-btn" onClick={() => setMenuTask(menuTask === task.id ? null : task.id)} title="More"><MoreHorizontal size={18}/></button>{menuTask === task.id && <div className="task-menu"><button onClick={() => openEditTask(task)}>Edit task</button><button className="danger-action" onClick={() => void deleteTask(task)}><Trash2 size={14}/> Delete</button></div>}</div></div>
            </article>)}</div> : <div className="empty-state"><div className="empty-icon"><CheckCheck size={25}/></div><h3>{query ? 'No matching tasks' : filter === 'completed' ? 'Nothing completed yet' : filter === 'today' ? 'A clear day ahead.' : 'Your list is looking fresh.'}</h3><p>{query ? 'Try another search term.' : filter === 'today' ? 'Add a task for today and get the momentum going.' : 'Add a task whenever something comes to mind.'}</p>{!query && <button className="primary-btn" onClick={openNewTask}><Plus size={16}/> Create a task</button>}</div>}
          </div>
          <footer className="page-footer"><span>MADE FOR YOUR MOMENTUM</span><span><span className="footer-dot"/> Everything is up to date</span></footer>
        </div>
      </section>
      {showComposer && <div className="modal-backdrop" onMouseDown={e => {if (e.target === e.currentTarget) setShowComposer(false)}}><form className="task-modal" onSubmit={saveTask}>
        <div className="modal-head"><div><span className="eyebrow">{editing ? 'REFINE YOUR PLAN' : 'MAKE IT HAPPEN'}</span><h2>{editing ? 'Edit task' : 'Create a task'}</h2></div><button type="button" className="icon-btn" onClick={() => setShowComposer(false)}><X size={19}/></button></div>
        <label>Task title<input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="What needs to get done?" maxLength={180} required/></label>
        <label>Notes <span className="optional">OPTIONAL</span><textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Add a little more detail..." rows={3}/></label>
        <div className="modal-fields"><label>Due date<input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)}/></label><label>Priority<select value={priority} onChange={e => setPriority(e.target.value as Task['priority'])}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label></div>
        {taskError && <div className="notice error">{taskError}</div>}
        <div className="modal-actions"><button type="button" className="subtle-btn" onClick={() => setShowComposer(false)}>Cancel</button><button className="primary-btn" disabled={savingTask || !title.trim()}>{savingTask ? <span className="spinner"/> : <><Plus size={16}/>{editing ? 'Save changes' : 'Add task'}</>}</button></div>
      </form></div>}
    </main>
  )
}
