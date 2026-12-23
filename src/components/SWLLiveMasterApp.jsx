import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { jsPDF } from 'jspdf'
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  serverTimestamp,
  Timestamp
} from 'firebase/firestore'
import { initializeApp, getApps } from 'firebase/app'
import {
  getAuth,
  createUserWithEmailAndPassword,
  signOut as secondarySignOut,
  updatePassword,
  updateProfile,
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail
} from 'firebase/auth'
import { db, auth, isFirebaseConfigured, firebaseConfig } from '../firebase'
import { useAuth, checkIsAdminEmail } from '../context/AuthContext'
import { getOrCreateDeviceId, detectDeviceName, getDeviceDetails, getHardwareModelId, detectPhoneModel } from '../services/deviceService'
import { useNotifications } from '../context/NotificationContext'
import InAppArrivalToast from './InAppArrivalToast'
import { Icons as BaseIcons } from './SWLDesignShowcase'
import './SWLDesignShowcase.css'

export function isUserAdmin(u) {
  if (!u) return false
  const email = (u.email || '').toLowerCase().trim()

  // Compare by Email:
  // Employee Jai: jai@softwindlabs.com -> Employee
  if (email === 'jai@softwindlabs.com') return false

  // Admin Jai Chaturvedi: admin@softwindlabs.com / jai.chaturvedi@softwindlabs.com -> Admin
  return (
    email === 'admin@softwindlabs.com' ||
    email === 'jai.chaturvedi@softwindlabs.com' ||
    email.startsWith('admin@') ||
    checkIsAdminEmail(email) ||
    (u.role || '').toLowerCase().trim() === 'admin' ||
    u.isAdmin === true
  )
}

export function WhatsAppIcon({ size = 20, color = 'currentColor' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color} style={{ display: 'inline-block', verticalAlign: 'middle' }}>
      <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2m.01 1.67c2.2 0 4.26.86 5.82 2.42a8.225 8.225 0 0 1 2.41 5.83c0 4.54-3.7 8.24-8.24 8.24-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.196 8.196 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24m4.52 11.66c-.25-.13-1.47-.72-1.7-.81-.23-.08-.39-.13-.56.13-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.13-1.06-.39-2.02-1.25-.75-.67-1.26-1.5-1.4-1.75-.15-.25-.02-.39.11-.51.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.13-.56-1.35-.77-1.85-.2-.49-.4-.42-.56-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1 0 1.24.9 2.44 1.03 2.61.13.17 1.77 2.7 4.29 3.79.6.26 1.07.41 1.43.53.6.19 1.15.16 1.58.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.15-1.18-.06-.11-.22-.17-.47-.29z"/>
    </svg>
  )
}

const Icons = {
  ...BaseIcons,
  WhatsApp: WhatsAppIcon,
  Theme: ({ active }) => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.5 : 2} strokeLinecap="round" strokeLinejoin="round">
      <circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/>
      <circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/>
      <circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>
      <circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/>
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.563-2.512 5.563-5.563C21.438 6.5 17.5 2 12 2z"/>
    </svg>
  ),
  Eye: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  ),
  EyeOff: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  ),
  Mail: BaseIcons.Mail || (() => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
      <polyline points="22,6 12,13 2,6"/>
    </svg>
  )),
  Document: BaseIcons.Document || (() => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
      <line x1="16" y1="13" x2="8" y2="13"/>
      <line x1="16" y1="17" x2="8" y2="17"/>
      <polyline points="10 9 9 9 8 9"/>
    </svg>
  ))
}
import { todayDateKey, monthKey, formatTime, buildEmployeeSchedule, getMonthWorkingDays, getDateRangeWorkingDays, formatMonthLabel, getAvailableMonthKeys, getHoliday, getHolidaysInMonth, PORTAL_START_DATE } from '../utils/dateHelpers'
import {
  subscribeLeaves,
  submitLeaveRequest,
  reviewLeaveRequest,
  cancelLeaveRequest,
  deleteLeaveRequest,
  clearLeaveRecords
} from '../services/leaveService'
import {
  subscribeOfficeNetworkConfig,
  checkGeofence,
  saveOfficeNetworkConfig,
  getCurrentGpsCoordinates,
  watchGpsCoordinates,
  subscribeOfficeTimingConfig,
  saveOfficeTimingConfig,
  formatTime24to12,
  DEFAULT_OFFICE_TIMING,
  checkIsPunchLate,
  getAttendanceLateInfo,
  getLocalOfficeTiming,
  autoResolveRecordIfPastShiftEnd,
  autoResolveMissingPunchOuts
} from '../services/networkService'

const DEFAULT_AVATARS = {
  rahul: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=400&h=400&q=80',
  amit: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&h=400&q=80',
  neha: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&h=400&q=80',
  rohit: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&h=400&q=80',
  pooja: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&h=400&q=80',
  sahil: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=400&h=400&q=80',
  anjali: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&h=400&q=80'
}

/* Monochrome line icons that replace the old emoji. Sized 1em so they sit in text like the emoji did. */
const GLYPH_PATHS = {
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  timer: <><circle cx="12" cy="13.5" r="7.5" /><path d="M12 10v3.5l2 1.5M10 2.5h4" /></>,
  user: <><circle cx="12" cy="8" r="3.8" /><path d="M4.5 20.5c.6-3.6 3.6-5.5 7.5-5.5s6.9 1.9 7.5 5.5" /></>,
  users: <><circle cx="9" cy="8.5" r="3.3" /><path d="M2.8 19.5c.5-3.2 3-5 6.2-5s5.7 1.8 6.2 5M15.5 5.3a3.3 3.3 0 0 1 0 6.4M17.6 14.8c1.9.6 3.2 2.2 3.6 4.7" /></>,
  shield: <path d="M12 3.2l7.5 2.8v5.6c0 4.3-3.1 7.9-7.5 9.2-4.4-1.3-7.5-4.9-7.5-9.2V6z" />,
  refresh: <path d="M19.5 10.5A7.7 7.7 0 0 0 5.6 7.4L4.5 9M4.5 4.5V9H9M4.5 13.5a7.7 7.7 0 0 0 13.9 3.1l1.1-1.6M19.5 19.5V15H15" />,
  block: <><circle cx="12" cy="12" r="8.5" /><path d="M6 6l12 12" /></>,
  pin: <><path d="M12 21s-6.5-5.8-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5.2-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  camera: <><path d="M4 8.5h3.2l1.8-2.5h6l1.8 2.5H20v10.5H4z" /><circle cx="12" cy="13.3" r="3.3" /></>,
  mail: <><rect x="3" y="5.5" width="18" height="13" rx="1.5" /><path d="M3.5 7l8.5 6.3L20.5 7" /></>,
  phone: <><rect x="7" y="2.5" width="10" height="19" rx="2" /><path d="M11 18.3h2" /></>,
  info: <><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5.2M12 7.8v.1" /></>,
  trash: <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.9 12.5h9.2l.9-12.5M10.2 10.5v6M13.8 10.5v6" />,
  bell: <><path d="M17.5 9a5.5 5.5 0 0 0-11 0c0 6-2.5 8-2.5 8h16s-2.5-2-2.5-8" /><path d="M13.6 20.5a1.8 1.8 0 0 1-3.2 0" /></>,
  edit: <path d="M4.5 19.5h3.8L19 8.8 15.2 5 4.5 15.7zM13.5 6.7l3.8 3.8" />,
  inbox: <><path d="M3.5 13l2.8-7.5h11.4L20.5 13v6h-17z" /><path d="M3.5 13h5l1 2h5l1-2h5" /></>,
  search: <><circle cx="10.5" cy="10.5" r="6" /><path d="M15 15l5 5" /></>,
  clip: <path d="M19 11.5l-7.3 7.3a4.6 4.6 0 0 1-6.5-6.5l7.7-7.7a3 3 0 0 1 4.3 4.3l-7.6 7.6a1.5 1.5 0 0 1-2.2-2.2l6.9-6.9" />,
  download: <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M4.5 19.5h15" />,
}
function Glyph({ k, size = '1em', style }) {
  if (k === 'dot') {
    return <span aria-hidden="true" style={{ display: 'inline-block', width: '0.6em', height: '0.6em', borderRadius: '50%', background: 'currentColor', verticalAlign: '0.05em', ...style }} />
  }
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'inline-block', verticalAlign: '-0.14em', flexShrink: 0, ...style }}>
      {GLYPH_PATHS[k] || GLYPH_PATHS.info}
    </svg>
  )
}

/**
 * Optimizes an image file (camera or gallery) to a clean, fast-loading base64 data URL.
 */
function processImageFile(file, maxWidth = 350, maxHeight = 350, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('No file selected'))
    if (!file.type || !file.type.startsWith('image/')) {
      return reject(new Error('Please select a valid image file (JPG, PNG, WebP).'))
    }
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new Image()
      img.onload = () => {
        let width = img.width
        let height = img.height

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width)
            width = maxWidth
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height)
            height = maxHeight
          }
        }

        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, width, height)
        const dataUrl = canvas.toDataURL('image/jpeg', quality)
        resolve(dataUrl)
      }
      img.onerror = () => reject(new Error('Failed to parse image file.'))
      img.src = e.target.result
    }
    reader.onerror = () => reject(new Error('Failed to read image file.'))
    reader.readAsDataURL(file)
  })
}

/**
 * Triggers an immediate purge of Service Worker caches and reloads the app.
 */
export async function triggerAppUpdateReload() {
  try {
    let hasWaitingUpdate = false
    if ('caches' in window) {
      const keys = await caches.keys()
      await Promise.all(keys.map((k) => caches.delete(k)))
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations()
      for (const r of regs) {
        await r.update().catch(() => {})
        if (r.waiting) {
          hasWaitingUpdate = true
          r.waiting.postMessage({ type: 'SKIP_WAITING' })
        }
      }
    }
    if (hasWaitingUpdate) {
      setTimeout(() => {
        window.location.reload()
      }, 300)
      return 'updating'
    }
    return 'latest'
  } catch (_) {
    return 'latest'
  }
}

function AppUpdateSyncButton({ label = 'Check for Updates & Reload App', style = {} }) {
  const [status, setStatus] = useState('idle') // 'idle' | 'checking' | 'latest' | 'updating'

  const handleSync = async () => {
    if (status === 'checking' || status === 'updating') return
    setStatus('checking')
    const result = await triggerAppUpdateReload()
    if (result === 'updating') {
      setStatus('updating')
    } else {
      setStatus('latest')
      setTimeout(() => setStatus('idle'), 3000)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <button
        type="button"
        onClick={handleSync}
        disabled={status === 'checking' || status === 'updating'}
        style={{
          background: status === 'latest'
            ? '#EDF5EF'
            : '#FFFFFF',
          color: status === 'latest' ? '#23683D' : '#3A342B',
          border: status === 'latest' ? '1px solid #BAD7C2' : '1px solid #D3C6AC',
          borderRadius: 8,
          padding: '8px 16px',
          fontSize: '0.74rem',
          fontWeight: 500,
          cursor: status === 'checking' ? 'wait' : 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          boxShadow: 'none',
          transition: 'all 0.2s ease',
          ...style
        }}
        title="Check for newest server updates without losing your bottom navigation"
      >
        <span>{status === 'checking' ? <Glyph k="clock" /> : (status === 'latest' ? '✓' : <Glyph k="refresh" />)}</span>
        <span>
          {status === 'checking'
            ? 'Checking for Updates...'
            : (status === 'updating'
                ? 'Installing Update...'
                : (status === 'latest' ? 'App is Up to Date (v2.4)' : label))}
        </span>
      </button>
    </div>
  )
}

/* Reusable Universal User Avatar (Shows Photo if uploaded, otherwise First Letter of Name) */
function UserAvatar({
  name = 'User',
  photoURL = null,
  size = 40,
  fontSize,
  style = {},
  onClick,
  title,
  border = 'none'
}) {
  const safeName = (typeof name === 'string' && name.trim()) ? name.trim() : 'User'
  const letter = safeName.charAt(0).toUpperCase()

  // Elegant distinct gradients based on the character code
  const colorGradients = [
    '#23409A', // Deep Blue (A, I, Q, Y)
    '#23683D', // Emerald Green (B, J, R, Z)
    '#23409A', // Purple (C, K, S)
    '#5B3E9E', // Amber/Gold (D, L, T)
    '#A82F22', // Rose (E, M, U)
    '#23683D', // Teal/Cyan (F, N, V)
    '#5B3E9E', // Orange (G, O, W)
    '#23409A'  // Indigo (H, P, X)
  ]
  const charCode = (letter.charCodeAt(0) || 0)
  const bg = colorGradients[charCode % colorGradients.length]

  if (photoURL && typeof photoURL === 'string' && (photoURL.startsWith('http') || photoURL.startsWith('data:image'))) {
    return (
      <img
        src={photoURL}
        alt={safeName}
        title={title || safeName}
        onClick={onClick}
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          objectFit: 'cover',
          border: border,
          cursor: onClick ? 'pointer' : 'default',
          display: 'block',
          flexShrink: 0,
          ...style
        }}
      />
    )
  }

  const calcFontSize = fontSize || `${Math.max(12, Math.round(size * 0.44))}px`

  return (
    <div
      title={title || safeName}
      onClick={onClick}
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: bg,
        color: '#FFFFFF',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: calcFontSize,
        fontWeight: 600,
        textTransform: 'uppercase',
        userSelect: 'none',
        border: border,
        cursor: onClick ? 'pointer' : 'default',
        flexShrink: 0,
        boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)',
        letterSpacing: '-0.02em',
        ...style
      }}
    >
      {letter}
    </div>
  )
}

/* Reusable Selfie Thumbnail with Click-to-Zoom */
function SelfieThumb({ url, onClick, title, size = 36 }) {
  if (!url) return null
  return (
    <img
      src={url}
      alt={title || 'Selfie'}
      title={title || 'Click to view full photo'}
      className="swl-selfie-thumb"
      style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', border: '2px solid #2F7D4B', cursor: 'pointer' }}
      onClick={(e) => {
        e.stopPropagation()
        onClick && onClick()
      }}
    />
  )
}

/* Reusable Pair of Check-In & Check-Out Selfie Thumbnails */
function SelfiePairThumbs({
  inUrl,
  outUrl,
  onViewSelfie,
  date,
  name,
  inLoc,
  outLoc,
  inTime,
  outTime,
  size = 32
}) {
  if (!inUrl && !outUrl) return null
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
      {inUrl && (
        <div style={{ position: 'relative', display: 'inline-block' }}>
          <img
            src={inUrl}
            alt="Check-In Selfie"
            title={`${name || 'Employee'} — Check-In Selfie (Click to Zoom)`}
            style={{
              width: size,
              height: size,
              borderRadius: '50%',
              objectFit: 'cover',
              border: '2px solid #2F7D4B',
              cursor: 'pointer',
              display: 'block'
            }}
            onClick={(e) => {
              e.stopPropagation()
              onViewSelfie &&
                onViewSelfie({
                  photoUrl: inUrl,
                  name: `${name || 'Employee'} (Check-In)`,
                  date,
                  time: inTime,
                  location: inLoc
                })
            }}
          />
          <span
            style={{
              position: 'absolute',
              bottom: -2,
              right: -2,
              background: '#2F7D4B',
              color: '#FFFFFF',
              fontSize: '0.48rem',
              fontWeight: 600,
              padding: '1px 3px',
              borderRadius: 3,
              lineHeight: 1
            }}
          >
            IN
          </span>
        </div>
      )}
      {outUrl && (
        <div style={{ position: 'relative', display: 'inline-block' }}>
          <img
            src={outUrl}
            alt="Check-Out Selfie"
            title={`${name || 'Employee'} — Check-Out Selfie (Click to Zoom)`}
            style={{
              width: size,
              height: size,
              borderRadius: '50%',
              objectFit: 'cover',
              border: '2px solid #6E4BAE',
              cursor: 'pointer',
              display: 'block'
            }}
            onClick={(e) => {
              e.stopPropagation()
              onViewSelfie &&
                onViewSelfie({
                  photoUrl: outUrl,
                  name: `${name || 'Employee'} (Check-Out)`,
                  date,
                  time: outTime,
                  location: outLoc
                })
            }}
          />
          <span
            style={{
              position: 'absolute',
              bottom: -2,
              right: -2,
              background: '#6E4BAE',
              color: '#FFFFFF',
              fontSize: '0.48rem',
              fontWeight: 600,
              padding: '1px 3px',
              borderRadius: 3,
              lineHeight: 1
            }}
          >
            OUT
          </span>
        </div>
      )}
    </div>
  )
}

/* Reusable Check Location Link Button (Hidden per user request across all profiles) */
function LocationBtn() {
  return null
}

/* Live Team Arrivals Modal (Bell Notification Feed) */
function LiveArrivalsModal({ onClose, onViewSelfie }) {
  const { user, profile } = useAuth()
  const {
    notifications,
    unreadCount,
    markAllAsRead,
    clearAllNotifications,
    pushPermission,
    requestPushPermission,
    triggerArrivalAlert
  } = useNotifications()

  useEffect(() => {
    if (unreadCount > 0) {
      markAllAsRead()
    }
  }, [unreadCount, markAllAsRead])

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(30, 26, 20, 0.75)',
        backdropFilter: 'blur(5px)',
        zIndex: 99990,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '16px'
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: 12,
          padding: 16,
          maxWidth: 420,
          width: '100%',
          maxHeight: '85vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 8px 24px rgba(30, 26, 20, 0.12)',
          marginTop: '36px'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, borderBottom: '1px solid #E6DCC8', paddingBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <img
              src="/softwind-logo.png"
              alt="Softwind Labs Logo"
              style={{
                width: 28,
                height: 28,
                borderRadius: 6,
                objectFit: 'contain',
                background: '#FFFFFF',
                padding: '2px',
                border: '1px solid #E6DCC8',
                boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)'
              }}
            />
            <div>
              <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 600, color: '#1E1A14' }}>
                Softwind Labs • Live Activity Feed
              </h4>
              <p style={{ margin: 0, fontSize: '0.68rem', color: '#6E6658' }}>
                {notifications.length} live update{notifications.length === 1 ? '' : 's'} recorded today
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {notifications.length > 0 && (
              <button
                onClick={clearAllNotifications}
                style={{
                  background: '#F3EDDF',
                  border: 'none',
                  borderRadius: 6,
                  padding: '4px 8px',
                  fontSize: '0.68rem',
                  fontWeight: 500,
                  color: '#6E6658',
                  cursor: 'pointer'
                }}
              >
                Clear
              </button>
            )}
            <button
              onClick={onClose}
              style={{
                background: '#F3EDDF',
                border: 'none',
                width: 28,
                height: 28,
                borderRadius: '50%',
                fontSize: '0.85rem',
                cursor: 'pointer',
                color: '#6E6658'
              }}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Quick Pop-up Alert Action */}
        {pushPermission !== 'granted' && typeof window !== 'undefined' && 'Notification' in window && (
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <button
              type="button"
              onClick={requestPushPermission}
              style={{
                flex: 1,
                background: '#23409A',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: 10,
                padding: '9px 10px',
                fontSize: '0.74rem',
                fontWeight: 500,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6
              }}
            >
              Allow Pop-up Alerts
            </button>
          </div>
        )}

        <div className="no-scrollbar" style={{ overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 8, scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
          {notifications.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '36px 12px', color: '#9B9282' }}>
              <div style={{ fontSize: '2rem', marginBottom: 6 }}><Glyph k="inbox" /></div>
              <div style={{ fontSize: '0.82rem', fontWeight: 500, color: '#544D41' }}>No Arrival Alerts Yet</div>
              <p style={{ margin: '4px 0 0', fontSize: '0.72rem' }}>
                You will be notified in real-time as colleagues punch in or out!
              </p>
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                style={{
                  background: n.read ? '#FFFFFF' : '#EDF5EF',
                  border: `1px solid ${n.read ? '#E6DCC8' : '#BAD7C2'}`,
                  borderRadius: 12,
                  padding: '9px 11px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {n.photoUrl ? (
                    <SelfieThumb
                      url={n.photoUrl}
                      title={`${n.name}'s arrival selfie`}
                      onClick={() =>
                        onViewSelfie &&
                        onViewSelfie({
                          photoUrl: n.photoUrl,
                          name: n.name,
                          date: todayDateKey(),
                          time: n.time
                        })
                      }
                    />
                  ) : (
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: '50%',
                        background: '#EEF2FA',
                        color: '#23409A',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '0.9rem',
                        fontWeight: 600
                      }}
                    >
                      {n.name?.[0] || 'U'}
                    </div>
                  )}
                  <div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#1E1A14' }}>
                      {n.name}
                    </div>
                    <div style={{ fontSize: '0.68rem', color: '#6E6658' }}>
                      {n.message || (n.type === 'out' ? `Check-out ${n.time}` : `Check-in ${n.time}`)}
                    </div>
                  </div>
                </div>
                <span
                  style={{
                    background: n.type === 'out' ? '#E9E1F5' : '#DCEBE0',
                    color: n.type === 'out' ? '#4A3282' : '#1C5532',
                    fontSize: '0.62rem',
                    fontWeight: 600,
                    padding: '2px 7px',
                    borderRadius: 999
                  }}
                >
                  {n.type === 'out' ? 'Departure' : 'Arrival'}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

/* Global Selfie Zoom Modal with Location & Employee Metadata */
function LiveSelfieZoomModal({ selfie, onClose }) {
  if (!selfie) return null
  const lat = selfie.location?.latitude ?? selfie.location?.lat
  const lng = selfie.location?.longitude ?? selfie.location?.lng
  const hasCoords = lat != null && lng != null
  const gmapsUrl = hasCoords ? `https://www.google.com/maps?q=${lat},${lng}` : null

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(30, 26, 20, 0.85)',
        backdropFilter: 'blur(6px)',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: 12,
          padding: 18,
          maxWidth: 380,
          width: '100%',
          boxShadow: '0 8px 24px rgba(30, 26, 20, 0.12)',
          textAlign: 'center'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ textAlign: 'left' }}>
            <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 600, color: '#1E1A14' }}>
              {selfie.name || 'Punch Selfie Preview'}
            </h4>
            <p style={{ margin: '2px 0 0 0', fontSize: '0.72rem', color: '#6E6658' }}>
              {selfie.date || ''} {selfie.time ? `• ${selfie.time}` : ''}
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              border: 'none',
              background: '#F3EDDF',
              width: 28,
              height: 28,
              borderRadius: '50%',
              fontSize: '0.9rem',
              cursor: 'pointer',
              color: '#6E6658'
            }}
          >
            ✕
          </button>
        </div>

        <img
          src={selfie.photoUrl}
          alt="Punch Selfie Zoom"
          style={{
            width: '100%',
            maxHeight: '340px',
            borderRadius: 12,
            objectFit: 'cover',
            border: '1px solid #E6DCC8'
          }}
        />

        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: '#F3EDDF',
              color: '#544D41',
              border: 'none',
              borderRadius: 10,
              padding: '10px',
              fontSize: '0.8rem',
              fontWeight: 500,
              cursor: 'pointer'
            }}
          >
            Close Preview
          </button>
        </div>
      </div>
    </div>
  )
}


function playPunchChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime
    const osc1 = ctx.createOscillator()
    const gain1 = ctx.createGain()
    osc1.type = 'sine'
    osc1.frequency.setValueAtTime(587.33, now)
    gain1.gain.setValueAtTime(0.15, now)
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.22)
    osc1.connect(gain1)
    gain1.connect(ctx.destination)
    osc1.start(now)
    osc1.stop(now + 0.22)

    const osc2 = ctx.createOscillator()
    const gain2 = ctx.createGain()
    osc2.type = 'sine'
    osc2.frequency.setValueAtTime(880, now + 0.12)
    gain2.gain.setValueAtTime(0.18, now + 0.12)
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.45)
    osc2.connect(gain2)
    gain2.connect(ctx.destination)
    osc2.start(now + 0.12)
    osc2.stop(now + 0.45)
  } catch (e) {
    // Audio autoplay restrictions
  }
}

export default function SWLLiveMasterApp() {
  const { user, profile, isAdmin, login, loginWithGoogle, logout, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  // App Theme: Permanently fixed to Emerald Forest & Teal
  const currentTheme = 'theme-emerald'

  // Active screen state matching showcase names:
  // Employee: 'emp_home' | 'emp_checkin' | 'emp_history' | 'emp_leave' | 'emp_profile'
  // Admin: 'adm_dashboard' | 'adm_employees' | 'adm_details' | 'adm_approvals' | 'adm_reports' | 'adm_profile'
  const [activeScreen, setActiveScreen] = useState(() => {
    if (!user) return 'login'
    const p = typeof window !== 'undefined' ? window.location.pathname : '/'
    if (isAdmin) {
      if (p === '/admin/reports') return 'adm_reports'
      if (p === '/admin/users' || p === '/admin/employees') return 'adm_employees'
      if (p === '/admin/profile') return 'adm_profile'
      if (p === '/leaves' || p === '/admin/leaves') return 'adm_approvals'
      return 'adm_dashboard'
    }
    if (p === '/checkin') return 'emp_checkin'
    if (p === '/leaves') return 'emp_leave'
    if (p === '/history') return 'emp_history'
    if (p === '/profile') return 'emp_profile'
    return 'emp_home'
  })

  // Effective screen calculation: authenticated users NEVER see login screen
  const effectiveScreen = useMemo(() => {
    if (!user) return 'login'
    if (activeScreen === 'login') {
      const p = location.pathname
      if (isAdmin) {
        if (p === '/admin/reports') return 'adm_reports'
        if (p === '/admin/users' || p === '/admin/employees') return 'adm_employees'
        if (p === '/admin/profile') return 'adm_profile'
        if (p === '/leaves' || p === '/admin/leaves') return 'adm_approvals'
        return 'adm_dashboard'
      }
      if (p === '/checkin') return 'emp_checkin'
      if (p === '/leaves') return 'emp_leave'
      if (p === '/history') return 'emp_history'
      if (p === '/profile') return 'emp_profile'
      return 'emp_home'
    }
    return activeScreen
  }, [user, activeScreen, isAdmin, location.pathname])

  // Selected employee for admin details drill-down
  const [selectedEmp, setSelectedEmp] = useState(null)
  const [empDetailOrigin, setEmpDetailOrigin] = useState('adm_employees')

  // Top-level Selfie Zoom Preview Modal
  const [selectedSelfieModal, setSelectedSelfieModal] = useState(null)

  // Office Geofence & Timing Configuration
  const [officeConfig, setOfficeConfig] = useState(null)
  const [officeTiming, setOfficeTiming] = useState(() => getLocalOfficeTiming())
  const [showGeofenceModal, setShowGeofenceModal] = useState(false)
  const [showTimingModal, setShowTimingModal] = useState(false)
  const [showWhatsAppModal, setShowWhatsAppModal] = useState(false)
  const [adminAttendanceModal, setAdminAttendanceModal] = useState(null)

  // Real-time listener for office geofence & timing settings
  useEffect(() => {
    const unsubGeo = subscribeOfficeNetworkConfig((cfg) => {
      setOfficeConfig(cfg)
    })
    const unsubTiming = subscribeOfficeTimingConfig((t) => {
      setOfficeTiming(t)
    })
    return () => {
      if (unsubGeo) unsubGeo()
      if (unsubTiming) unsubTiming()
    }
  }, [])

  // Auto Punch-Out Background Resolver (5:30 PM cutoff):
  // Automatically punches out any employee who checked in but forgot to punch out (at 5:30 PM)
  useEffect(() => {
    if (!isFirebaseConfigured || !db || !user?.uid) return
    let cancelled = false

    async function checkAutoPunchOut() {
      if (cancelled) return
      try {
        const todayKey = todayDateKey()
        // 1. Check current user's attendance records for past days or today
        const qUser = query(
          collection(db, 'attendance'),
          where('uid', '==', user.uid),
          where('date', '<=', todayKey)
        )
        const snapUser = await getDocs(qUser)
        if (!snapUser.empty && !cancelled) {
          const list = snapUser.docs.map(d => ({ id: d.id, ...d.data() }))
          await autoResolveMissingPunchOuts(list, officeTiming)
        }

        // 2. If user is Admin, also scan team punches for today
        if (isAdmin) {
          const qTeam = query(
            collection(db, 'attendance'),
            where('date', '==', todayKey)
          )
          const snapTeam = await getDocs(qTeam)
          if (!snapTeam.empty && !cancelled) {
            const teamList = snapTeam.docs.map(d => ({ id: d.id, ...d.data() }))
            await autoResolveMissingPunchOuts(teamList, officeTiming)
          }
        }
      } catch (err) {
        console.warn('Auto punch-out check error:', err)
      }
    }

    checkAutoPunchOut()
    const timerId = setInterval(checkAutoPunchOut, 30000)

    return () => {
      cancelled = true
      clearInterval(timerId)
    }
  }, [user?.uid, isAdmin, officeTiming])

  const SCREEN_PATH_MAP = {
    emp_home: '/',
    emp_checkin: '/checkin',
    emp_history: '/history',
    emp_leave: '/leaves',
    emp_profile: '/profile',
    adm_dashboard: '/admin',
    adm_employees: '/admin/employees',
    adm_details: '/admin/employees',
    adm_approvals: '/admin/leaves',
    adm_reports: '/admin/reports',
    adm_profile: '/admin/profile'
  }

  // Punch mode state for guarded check-in vs check-out navigation: 'auto' | 'checkin' | 'checkout' | 'status'
  const [punchMode, setPunchMode] = useState('auto')

  // Strictly role-isolated navigation handler with browser history tracking
  const handleNavigate = (targetScreen, pushHistory = true, options = {}) => {
    if (!user) {
      setActiveScreen('login')
      return
    }
    let validScreen = targetScreen
    if (isAdmin) {
      // Administrator is strictly restricted to administrator screens
      if (targetScreen.startsWith('emp_')) {
        console.warn('Admin account cannot access employee screens:', targetScreen)
        validScreen = 'adm_dashboard'
      }
    } else {
      // Employee is strictly restricted to employee screens
      if (targetScreen.startsWith('adm_')) {
        console.warn('Employee account cannot access admin screens:', targetScreen)
        validScreen = 'emp_home'
      }
    }

    if (options && options.punchMode) {
      setPunchMode(options.punchMode)
    } else {
      setPunchMode('auto')
    }

    setActiveScreen(validScreen)

    if (pushHistory && typeof window !== 'undefined') {
      try {
        const path = SCREEN_PATH_MAP[validScreen] || '/'
        window.history.pushState({ app: 'swl', screen: validScreen, time: Date.now() }, '', path)
      } catch (_) {}
    }
  }

  // Intercept Browser & Hardware Back Button so the app NEVER disappears or exits
  useEffect(() => {
    if (authLoading || !user) return

    // 1. Ensure initial history state is anchored to SWL App
    try {
      if (!window.history.state || window.history.state?.app !== 'swl') {
        const curPath = SCREEN_PATH_MAP[activeScreen] || location.pathname || '/'
        window.history.replaceState({ app: 'swl', screen: activeScreen, root: true }, '', curPath)
      }
    } catch (_) {}

    const onPopState = (event) => {
      // Priority 1: If any full-screen Modal is open, close the modal and stay on screen!
      if (selectedSelfieModal) {
        setSelectedSelfieModal(null)
        try {
          window.history.pushState({ app: 'swl', screen: activeScreen }, '', SCREEN_PATH_MAP[activeScreen] || '/')
        } catch (_) {}
        return
      }
      if (showGeofenceModal) {
        setShowGeofenceModal(false)
        try {
          window.history.pushState({ app: 'swl', screen: activeScreen }, '', SCREEN_PATH_MAP[activeScreen] || '/')
        } catch (_) {}
        return
      }
      if (showTimingModal) {
        setShowTimingModal(false)
        try {
          window.history.pushState({ app: 'swl', screen: activeScreen }, '', SCREEN_PATH_MAP[activeScreen] || '/')
        } catch (_) {}
        return
      }
      if (showWhatsAppModal) {
        setShowWhatsAppModal(false)
        try {
          window.history.pushState({ app: 'swl', screen: activeScreen }, '', SCREEN_PATH_MAP[activeScreen] || '/')
        } catch (_) {}
        return
      }

      // Priority 2: If on Admin Employee Details view, go back to Employees list
      if (activeScreen === 'adm_details') {
        const backTarget = empDetailOrigin || 'adm_employees'
        setActiveScreen(backTarget)
        setSelectedEmp(null)
        try {
          window.history.pushState({ app: 'swl', screen: backTarget }, '', SCREEN_PATH_MAP[backTarget] || '/admin/employees')
        } catch (_) {}
        return
      }

      // Priority 3: If on any sub-screen (Check-In, Leave, History, Profile, Reports), go back to Home / Dashboard
      const homeScreen = isAdmin ? 'adm_dashboard' : 'emp_home'
      const homePath = isAdmin ? '/admin' : '/'

      if (activeScreen !== homeScreen) {
        setActiveScreen(homeScreen)
        try {
          window.history.pushState({ app: 'swl', screen: homeScreen }, '', homePath)
        } catch (_) {}
        return
      }

      // Priority 4: If ALREADY on Home / Dashboard, prevent exiting the app!
      // Trap the back button gracefully so the app stays open and mounted.
      try {
        window.history.pushState({ app: 'swl', screen: homeScreen, root: true }, '', homePath)
      } catch (_) {}
    }

    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [
    authLoading,
    user,
    isAdmin,
    activeScreen,
    selectedSelfieModal,
    showGeofenceModal,
    showTimingModal,
    showWhatsAppModal,
    empDetailOrigin,
    location.pathname
  ])

  // Sync screen with URL and enforce strict role boundaries
  useEffect(() => {
    if (authLoading) return
    if (!user) {
      setActiveScreen('login')
      return
    }

    const p = location.pathname

    if (isAdmin) {
      // Administrator: can ONLY view admin routes and screens
      if (p === '/admin/reports') setActiveScreen('adm_reports')
      else if (p === '/admin/users' || p === '/admin/employees') setActiveScreen('adm_employees')
      else if (p === '/admin/profile') setActiveScreen('adm_profile')
      else if (p === '/leaves' || p === '/admin/leaves') setActiveScreen('adm_approvals')
      else if (activeScreen.startsWith('emp_')) setActiveScreen('adm_dashboard')
      else if (!activeScreen.startsWith('adm_')) setActiveScreen('adm_dashboard')
    } else {
      // Employee: can ONLY view employee routes and screens
      if (p === '/checkin') setActiveScreen('emp_checkin')
      else if (p === '/leaves') setActiveScreen('emp_leave')
      else if (p === '/history') setActiveScreen('emp_history')
      else if (p === '/profile') setActiveScreen('emp_profile')
      else if (activeScreen.startsWith('adm_')) setActiveScreen('emp_home')
      else if (!activeScreen.startsWith('emp_')) setActiveScreen('emp_home')
    }
  }, [user, isAdmin, authLoading, location.pathname])

  if (authLoading) {
    return (
      <div className={`swl-live-chassis-wrap ${currentTheme} ${isAdmin ? 'admin-mode' : 'employee-mode'}`} data-theme={currentTheme}>
        <div className="swl-phone-chassis">
          <div
            className="swl-phone-viewport"
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              minHeight: 0,
              overflow: 'hidden'
            }}
          >
            <div className="swl-splash-screen" style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <div className="swl-splash-logo-circle">
                <Icons.LogoWave />
              </div>
              <div className="swl-splash-title">SWL Attend</div>
              <div className="swl-splash-tagline">Track · Verify · Stay On Time</div>
              <div className="swl-splash-spinner" />
              <div className="swl-splash-loading-text">Connecting to workspace…</div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Not logged in -> Render pristine showcase Login Screen
  if (!user || effectiveScreen === 'login') {
    return (
      <div className={`swl-live-chassis-wrap ${currentTheme} ${isAdmin ? 'admin-mode' : 'employee-mode'}`} data-theme={currentTheme}>
        <div className="swl-phone-chassis">
          <div
            className="swl-phone-viewport"
            style={{
              position: 'relative',
              width: '100%',
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              flex: 1,
              minHeight: 0,
              overflow: 'hidden'
            }}
          >
          <InAppArrivalToast />
            <LiveLoginScreen
              onSuccess={(role) => {
                setActiveScreen(role === 'admin' ? 'adm_dashboard' : 'emp_home')
              }}
            />
          </div>
        </div>
      </div>
    )
  }

  // Logged In Shell: Renders active screen within the clean app container
  return (
    <div className={`swl-live-chassis-wrap ${currentTheme} ${isAdmin ? 'admin-mode' : 'employee-mode'}`} data-theme={currentTheme}>
      <div className="swl-phone-chassis">
        <div
          className="swl-phone-viewport"
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            minHeight: 0,
            overflow: 'hidden'
          }}
        >
          <InAppArrivalToast />
          {/* Employee Screens (Only rendered when user is Employee) */}
          {!isAdmin && effectiveScreen === 'emp_home' && (
            <LiveHomeScreen
              onNavigate={handleNavigate}
              officeConfig={officeConfig}
              officeTiming={officeTiming}
              onViewSelfie={setSelectedSelfieModal}
            />
          )}

          {!isAdmin && effectiveScreen === 'emp_checkin' && (
            <LiveCheckInScreen
              onNavigate={handleNavigate}
              officeConfig={officeConfig}
              officeTiming={officeTiming}
              punchMode={punchMode}
            />
          )}

          {!isAdmin && effectiveScreen === 'emp_history' && (
            <LiveAttendanceHistoryScreen
              onNavigate={handleNavigate}
              onViewSelfie={setSelectedSelfieModal}
              officeTiming={officeTiming}
            />
          )}

          {!isAdmin && effectiveScreen === 'emp_leave' && (
            <LiveLeaveAppScreen
              onNavigate={handleNavigate}
            />
          )}

          {!isAdmin && effectiveScreen === 'emp_profile' && (
            <LiveProfileScreen
              onNavigate={handleNavigate}
              onLogout={logout}
              onViewSelfie={setSelectedSelfieModal}
              officeConfig={officeConfig}
              officeTiming={officeTiming}
            />
          )}

          {/* Admin Screens (Only rendered when user is Admin) */}
          {isAdmin && effectiveScreen === 'adm_dashboard' && (
            <LiveAdminDashboardScreen
              onNavigate={handleNavigate}
              onOpenGeofence={() => setShowGeofenceModal(true)}
              onOpenTiming={() => setShowTimingModal(true)}
              onOpenWhatsAppReport={() => setShowWhatsAppModal(true)}
              onOpenAttendanceModal={setAdminAttendanceModal}
              onViewSelfie={setSelectedSelfieModal}
              officeTiming={officeTiming}
            />
          )}

          {isAdmin && effectiveScreen === 'adm_employees' && (
            <LiveAdminEmployeesScreen
              onNavigate={handleNavigate}
              officeTiming={officeTiming}
              onOpenWhatsAppReport={() => setShowWhatsAppModal(true)}
              onSelectEmployee={(emp) => {
                setSelectedEmp(emp)
                setEmpDetailOrigin('adm_employees')
                setActiveScreen('adm_details')
              }}
            />
          )}

          {isAdmin && effectiveScreen === 'adm_details' && (
            <LiveEmployeeDetailsScreen
              employee={selectedEmp}
              origin={empDetailOrigin}
              onNavigate={handleNavigate}
              onOpenAttendanceModal={setAdminAttendanceModal}
              onViewSelfie={setSelectedSelfieModal}
              officeTiming={officeTiming}
              onOpenWhatsAppReport={() => setShowWhatsAppModal(true)}
            />
          )}

          {isAdmin && effectiveScreen === 'adm_approvals' && (
            <LiveLeaveApprovalsScreen
              onNavigate={handleNavigate}
              onOpenWhatsAppReport={() => setShowWhatsAppModal(true)}
            />
          )}

          {isAdmin && effectiveScreen === 'adm_reports' && (
            <LiveReportsScreen
              onNavigate={handleNavigate}
              officeTiming={officeTiming}
              onOpenWhatsAppReport={() => setShowWhatsAppModal(true)}
              onOpenAttendanceModal={setAdminAttendanceModal}
              onViewSelfie={setSelectedSelfieModal}
              onSelectEmployee={(emp) => {
                setSelectedEmp(emp)
                setEmpDetailOrigin('adm_reports')
                setActiveScreen('adm_details')
              }}
            />
          )}

          {isAdmin && effectiveScreen === 'adm_profile' && (
            <LiveAdminProfileScreen
              onNavigate={handleNavigate}
              onLogout={logout}
              onOpenGeofence={() => setShowGeofenceModal(true)}
              onOpenTiming={() => setShowTimingModal(true)}
              onViewSelfie={setSelectedSelfieModal}
              officeConfig={officeConfig}
              officeTiming={officeTiming}
              onOpenWhatsAppReport={() => setShowWhatsAppModal(true)}
            />
          )}
        </div>
      </div>

      {/* Geofence Modal */}
      {showGeofenceModal && (
        <LiveGeofenceModal
          officeConfig={officeConfig}
          onClose={() => setShowGeofenceModal(false)}
          adminName={profile?.name || user?.displayName || 'Admin'}
        />
      )}

      {/* Office Timings & Shift Modal */}
      {showTimingModal && (
        <LiveOfficeTimingModal
          officeTiming={officeTiming}
          onClose={() => setShowTimingModal(false)}
          onSave={(newTiming) => setOfficeTiming(newTiming)}
          adminName={profile?.name || user?.displayName || 'Admin'}
        />
      )}

      {/* Admin Manual Attendance (Add / Edit / Delete) Modal */}
      {adminAttendanceModal && (
        <LiveAdminAttendanceModal
          config={adminAttendanceModal}
          officeTiming={officeTiming}
          officeConfig={officeConfig}
          adminName={profile?.name || user?.displayName || 'Admin'}
          onClose={() => setAdminAttendanceModal(null)}
        />
      )}

      {/* WhatsApp Attendance Report Modal */}
      {showWhatsAppModal && (
        <LiveWhatsAppReportModal
          officeTiming={officeTiming}
          adminName={profile?.name || user?.displayName || 'Admin'}
          onClose={() => setShowWhatsAppModal(false)}
        />
      )}

      {/* Global Selfie Zoom Preview Modal */}
      {selectedSelfieModal && (
        <LiveSelfieZoomModal
          selfie={selectedSelfieModal}
          onClose={() => setSelectedSelfieModal(null)}
        />
      )}
    </div>
  )
}

/* =========================================================================
   1. LIVE LOGIN SCREEN (EXACT SHOWCASE UI WITH REAL FIREBASE AUTH)
   ========================================================================= */
function LiveLoginScreen({ onSuccess }) {
  const { login, loginWithGoogle, resetPassword } = useAuth()
  const [profileRole, setProfileRole] = useState('employee') // 'employee' | 'admin'
  const [email, setEmail] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('swl_last_employee_email') || ''
    }
    return ''
  })
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  // Prefill helpful sample credentials or remember last employee email
  useEffect(() => {
    if (profileRole === 'admin') {
      setEmail('admin@softwindlabs.com')
      setPassword('admin123')
    } else {
      const saved = typeof window !== 'undefined' ? (localStorage.getItem('swl_last_employee_email') || '') : ''
      setEmail(saved)
      setPassword('')
    }
    setErrorMsg('')
  }, [profileRole])

  async function handleEmailLogin(e) {
    e.preventDefault()
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both email and password.')
      return
    }
    setSubmitting(true)
    setErrorMsg('')
    try {
      if (profileRole === 'employee' && typeof window !== 'undefined') {
        try {
          localStorage.setItem('swl_last_employee_email', email.trim())
        } catch {}
      }
      await login(email.trim(), password, profileRole)
      onSuccess(profileRole)
    } catch (err) {
      console.error('Login error:', err)
      let msg = err.message || 'Invalid email or password.'
      if (
        err.code === 'auth/invalid-credential' ||
        err.code === 'auth/user-not-found' ||
        err.code === 'auth/wrong-password' ||
        err.code === 'auth/too-many-requests'
      ) {
        msg = 'Incorrect email or password. Please try again.'
      }
      setErrorMsg(msg)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleGoogleLogin() {
    setSubmitting(true)
    setErrorMsg('')
    try {
      await loginWithGoogle(profileRole)
      onSuccess(profileRole)
    } catch (err) {
      console.error('Google login error:', err)
      setErrorMsg(err.message || 'Google sign-in was not completed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="swl-login-viewport">
      {/* Top Header & Brand */}
      <div className="swl-login-top-section">
        <div className="swl-login-brand-row" style={{ marginBottom: 12 }}>
          <div className="swl-logo-badge" style={{ width: 38, height: 38, borderRadius: 12 }}>
            <Icons.Logo />
          </div>
          <div>
            <span className="swl-login-brand-name" style={{ fontSize: '1.22rem', fontWeight: 600 }}>SWL Attend</span>
            <span style={{ display: 'block', fontSize: '0.64rem', color: '#6E6658', fontWeight: 500, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              Attendance Portal
            </span>
          </div>
        </div>

        {/* Welcome Message Greeting (Seamlessly placed at top) */}
        <div style={{ textAlign: 'center', marginBottom: 12, width: '100%' }}>
          <h2 className="swl-login-title" style={{ fontSize: '1.5rem', fontWeight: 600, color: '#1E1A14', marginBottom: 4, letterSpacing: '-0.02em' }}>
            {profileRole === 'admin' ? 'Admin sign in' : 'Sign in'}
          </h2>
          <p className="swl-login-sub" style={{ fontSize: '0.78rem', color: '#6E6658', lineHeight: 1.4, margin: 0 }}>
            {profileRole === 'admin'
              ? 'Manage employees, attendance and office settings.'
              : 'Choose your account type, then sign in to punch in.'}
          </p>
        </div>

        {/* Visual Profile Avatar Cards for Employee and Admin */}
        <div style={{ width: '100%', marginBottom: 10 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {/* Employee Card */}
            <div
              onClick={() => {
                setProfileRole('employee')
                setErrorMsg('')
                if (typeof window !== 'undefined' && !email) {
                  try {
                    setEmail(localStorage.getItem('swl_last_employee_email') || '')
                  } catch {}
                }
              }}
              style={{
                background: '#FFFFFF',
                border: profileRole === 'employee' ? '1.5px solid #1E1A14' : '1px solid #D3C6AC',
                borderRadius: 10,
                padding: profileRole === 'employee' ? '9.5px 11.5px' : '10px 12px',
                display: 'grid',
                gridTemplateColumns: 'auto 1fr',
                columnGap: 10,
                alignItems: 'center',
                textAlign: 'left',
                cursor: 'pointer',
                position: 'relative',
                boxShadow: 'none',
                transition: 'border-color 0.12s ease',
                transform: 'none'
              }}
            >
              {profileRole === 'employee' && (
                <div style={{
                  position: 'absolute',
                  top: 6,
                  right: 6,
                  width: 18,
                  height: 18,
                  borderRadius: '50%',
                  background: '#23409A',
                  color: '#FFFFFF',
                  fontSize: '0.62rem',
                  fontWeight: 600,
                  display: 'none',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  ✓
                </div>
              )}
              <div style={{ position: 'relative', marginBottom: 0, gridRow: 'span 2' }}>
                <div style={{
                  width: 34,
                  height: 34,
                  borderRadius: 8,
                  background: '#3A342B',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: 'none',
                  boxShadow: 'none'
                }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="7" r="4.2" fill="#FFFFFF" />
                    <path d="M4 19.5C4 16 7.5 13.5 12 13.5C16.5 13.5 20 16 20 19.5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
                    <rect x="10.5" y="15" width="3" height="4.5" rx="1" fill="#9B9282" />
                  </svg>
                </div>
                <span style={{
                  display: 'none',
                  position: 'absolute',
                  bottom: -2,
                  right: -2,
                  background: '#2F7D4B',
                  color: '#FFFFFF',
                  fontSize: '0.52rem',
                  borderRadius: 999,
                  padding: '1px 5px',
                  fontWeight: 600
                }}>
                  STAFF
                </span>
              </div>
              <div style={{ fontSize: '0.86rem', fontWeight: 600, color: '#1E1A14', lineHeight: 1.2, alignSelf: 'end' }}>
                Employee
              </div>
              <div style={{
                fontSize: '0.7rem',
                fontWeight: 400,
                color: '#6E6658',
                background: 'transparent',
                padding: 0,
                borderRadius: 0,
                marginTop: 1,
                alignSelf: 'start'
              }}>
                Staff Portal
              </div>
            </div>

            {/* Admin Card */}
            <div
              onClick={() => {
                setProfileRole('admin')
                setEmail('admin@softwindlabs.com')
                setPassword('admin123')
                setErrorMsg('')
              }}
              style={{
                background: '#FFFFFF',
                border: profileRole === 'admin' ? '1.5px solid #1E1A14' : '1px solid #D3C6AC',
                borderRadius: 10,
                padding: profileRole === 'admin' ? '9.5px 11.5px' : '10px 12px',
                display: 'grid',
                gridTemplateColumns: 'auto 1fr',
                columnGap: 10,
                alignItems: 'center',
                textAlign: 'left',
                cursor: 'pointer',
                position: 'relative',
                boxShadow: 'none',
                transition: 'border-color 0.12s ease',
                transform: 'none'
              }}
            >
              {profileRole === 'admin' && (
                <div style={{
                  position: 'absolute',
                  top: 6,
                  right: 6,
                  width: 18,
                  height: 18,
                  borderRadius: '50%',
                  background: '#23409A',
                  color: '#FFFFFF',
                  fontSize: '0.62rem',
                  fontWeight: 600,
                  display: 'none',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  ✓
                </div>
              )}
              <div style={{ position: 'relative', marginBottom: 0, gridRow: 'span 2' }}>
                <div style={{
                  width: 34,
                  height: 34,
                  borderRadius: 8,
                  background: '#3A342B',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: 'none',
                  boxShadow: 'none'
                }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M12 2L4.5 5.5V11C4.5 16.5 7.8 21 12 22C16.2 21 19.5 16.5 19.5 11V5.5L12 2Z" fill="#FFFFFF" fillOpacity="0.2" stroke="#FFFFFF" strokeWidth="2" strokeLinejoin="round" />
                    <circle cx="12" cy="9.5" r="2.8" fill="#FFFFFF" />
                    <path d="M8.2 16.5C8.5 14.5 10.2 13.5 12 13.5C13.8 13.5 15.5 14.5 15.8 16.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
                <span style={{
                  display: 'none',
                  position: 'absolute',
                  bottom: -2,
                  right: -2,
                  background: '#6E4BAE',
                  color: '#FFFFFF',
                  fontSize: '0.52rem',
                  borderRadius: 999,
                  padding: '1px 5px',
                  fontWeight: 600
                }}>
                  ADMIN
                </span>
              </div>
              <div style={{ fontSize: '0.86rem', fontWeight: 600, color: '#1E1A14', lineHeight: 1.2, alignSelf: 'end' }}>
                Administrator
              </div>
              <div style={{
                fontSize: '0.7rem',
                fontWeight: 400,
                color: '#6E6658',
                background: 'transparent',
                padding: 0,
                borderRadius: 0,
                marginTop: 1,
                alignSelf: 'start'
              }}>
                Admin Console
              </div>
            </div>
          </div>
        </div>

        {/* Active Context Chip */}
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          background: 'transparent',
          color: '#6E6658',
          border: 'none',
          padding: 0,
          borderRadius: 0,
          fontSize: '0.72rem',
          fontWeight: 400,
          marginBottom: 6
        }}>
          <span>{profileRole === 'admin' ? <Glyph k="shield" /> : <Glyph k="user" />}</span>
          <span>
            {profileRole === 'admin'
              ? 'Admin Mode: Manage Organization & Radius'
              : 'Employee Mode: Selfie Punch & Shifts'}
          </span>
        </div>
      </div>

      {/* Middle Form Section */}
      <div className="swl-login-mid-section">
        {errorMsg && (
          <div style={{
            background: '#F6DCD8',
            color: '#8C261B',
            fontSize: '0.74rem',
            padding: '8px 12px',
            borderRadius: '10px',
            marginBottom: '14px',
            textAlign: 'center',
            fontWeight: 600
          }}>
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleEmailLogin}>
          <div className="swl-form-group" style={{ marginBottom: 14 }}>
            <label style={{ fontSize: '0.76rem', fontWeight: 500, color: '#3A342B', marginBottom: 6, display: 'block' }}>
              {profileRole === 'admin' ? 'Admin Email Address' : 'Work Email Address'}
            </label>
            <div className="swl-input-box" style={{ padding: '12px 14px' }}>
              <Icons.User />
              <input
                id="swl-login-email"
                type="email"
                name="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={profileRole === 'admin' ? 'admin@softwindlabs.com' : 'employee@softwindlabs.com'}
              />
            </div>
          </div>

          <div className="swl-form-group" style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label style={{ fontSize: '0.76rem', fontWeight: 500, color: '#3A342B', margin: 0 }}>
                Security Password
              </label>
              <a
                href="#forgot"
                className="swl-forgot-link"
                style={{ margin: 0, fontSize: '0.74rem' }}
                onClick={async (e) => {
                  e.preventDefault()
                  const targetEmail = (email && email.includes('@')) ? email.trim() : prompt('Enter your registered email address to receive password reset link:')
                  if (targetEmail) {
                    try {
                      await resetPassword(targetEmail)
                      alert(`✓ Password reset email sent to ${targetEmail}. Please check your inbox or spam folder!`)
                    } catch (err) {
                      alert(err.message || 'Failed to send reset link.')
                    }
                  }
                }}
              >
                Forgot Password?
              </a>
            </div>
            <div className="swl-input-box" style={{ padding: '12px 14px', position: 'relative' }}>
              <Icons.Lock />
              <input
                type={showPassword ? 'text' : 'password'}
                name="auth_key"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                style={{ flex: 1, paddingRight: 32 }}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  right: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  padding: 4,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: showPassword ? '#1E1A14' : '#9B9282'
                }}
              >
                {showPassword ? <Icons.EyeOff /> : <Icons.Eye />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="swl-btn-login"
            disabled={submitting}
            style={{ padding: '13px', marginTop: 8, fontSize: '0.92rem', fontWeight: 500, borderRadius: 8 }}
          >
            {submitting ? 'Authenticating…' : (profileRole === 'admin' ? 'Sign In as Administrator' : 'Sign In as Employee')}
          </button>
        </form>

        <div style={{ marginTop: 12 }}>
          <div className="swl-divider" style={{ margin: '12px 0' }}>or continue with</div>
          <button
            type="button"
            className="swl-btn-google"
            onClick={handleGoogleLogin}
            disabled={submitting}
            style={{ padding: '12px', borderRadius: 8, minHeight: 46 }}
          >
            <Icons.Google />
            <span>{profileRole === 'admin' ? 'Sign in with Google (Admin)' : 'Sign in with Google (Employee)'}</span>
          </button>
        </div>
      </div>

      {/* Bottom Footer Section */}
      <div className="swl-login-bottom-section">
        <div className="swl-login-trust-pill">
          <span>256-Bit SSL Encrypted</span>
          <span>•</span>
          <span>GPS Geofenced</span>
        </div>
        <div style={{ marginTop: 8, display: 'flex', justifyContent: 'center' }}>
          <AppUpdateSyncButton
            label="Sync Latest App Version (v2.4)"
            style={{ borderRadius: 6, padding: '5px 10px', fontSize: '0.68rem', fontWeight: 500 }}
          />
        </div>
        <div className="swl-login-footer" style={{ margin: '6px 0 0 0', fontSize: '0.7rem' }}>
          Softwind Labs Attendance · <span>Corporate Workspace</span>
        </div>
      </div>
    </div>
  )
}

/* =========================================================================
   2. LIVE EMPLOYEE HOME SCREEN (SCREEN 3)
   ========================================================================= */
function LiveHomeScreen({ onNavigate, officeConfig, officeTiming, onViewSelfie }) {
  const { user, profile } = useAuth()
  const { unreadCount, pushPermission, requestPushPermission } = useNotifications()
  const [showNotifModal, setShowNotifModal] = useState(false)
  const todayKey = todayDateKey()
  const curMonth = monthKey()

  const [todayRecord, setTodayRecord] = useState(null)
  const [monthlyRecords, setMonthlyRecords] = useState([])
  const [teamToday, setTeamToday] = useState([])
  const [loading, setLoading] = useState(true)

  // Listen to employee's today record and current month records
  useEffect(() => {
    if (!user?.uid) return
    let active = true

    if (!isFirebaseConfigured || !db) {
      setTodayRecord(null)
      setMonthlyRecords([])
      setLoading(false)
      return
    }

    const todayQ = query(
      collection(db, 'attendance'),
      where('uid', '==', user.uid),
      where('date', '==', todayKey)
    )

    const unsubToday = onSnapshot(todayQ, (snap) => {
      if (!active) return
      if (!snap.empty) {
        const docData = { id: snap.docs[0].id, ...snap.docs[0].data() }
        setTodayRecord(docData)
        if (docData.checkInTime && !docData.checkOutTime) {
          autoResolveRecordIfPastShiftEnd(docData, officeTiming)
        }
      } else {
        setTodayRecord(null)
      }
    })

    const monthQ = query(
      collection(db, 'attendance'),
      where('uid', '==', user.uid),
      where('month', '==', curMonth)
    )

    const unsubMonth = onSnapshot(monthQ, (snap) => {
      if (!active) return
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      list.sort((a, b) => {
        const dDiff = (a.date || '').localeCompare(b.date || '')
        if (dDiff !== 0) return dDiff
        const aT = a.checkInTime?.seconds || (a.checkInTime ? new Date(a.checkInTime).getTime() : 0)
        const bT = b.checkInTime?.seconds || (b.checkInTime ? new Date(b.checkInTime).getTime() : 0)
        return aT - bT
      })
      setMonthlyRecords(list)
      setLoading(false)
    })

    // Listen to all team punches for today
    const teamQ = query(collection(db, 'attendance'), where('date', '==', todayKey))
    const unsubTeam = onSnapshot(teamQ, (snap) => {
      if (!active) return
      setTeamToday(snap.docs.map(d => ({ id: d.id, ...d.data() })))
    })

    return () => {
      active = false
      unsubToday()
      unsubMonth()
      unsubTeam()
    }
  }, [user?.uid, todayKey, curMonth])

  // Compute live monthly stats
  const { presentCount, absentCount, effectiveWorkingDays } = useMemo(() => {
    return buildEmployeeSchedule(monthlyRecords, curMonth, { uid: user?.uid })
  }, [monthlyRecords, curMonth, user?.uid])

  const officeCutoffStr = useMemo(() => {
    try {
      const [h, m] = (officeTiming?.startTime || '09:00').split(':').map(Number)
      const totalM = h * 60 + m + Number(officeTiming?.graceMinutes != null ? officeTiming.graceMinutes : 30)
      const cutoffH = Math.floor(totalM / 60) % 24
      const cutoffM = totalM % 60
      return formatTime24to12(`${String(cutoffH).padStart(2, '0')}:${String(cutoffM).padStart(2, '0')}`)
    } catch {
      return '09:30 AM'
    }
  }, [officeTiming])

  const lateCount = useMemo(() => {
    return monthlyRecords.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
  }, [monthlyRecords, officeTiming])

  const nowMins = new Date().getHours() * 60 + new Date().getMinutes()
  const [endH, endM] = (officeTiming?.endTime || '18:00').split(':').map(Number)
  const cutoffMins = (isNaN(endH) ? 18 : endH) * 60 + (isNaN(endM) ? 0 : endM)
  const isPastShiftEnd = nowMins >= cutoffMins

  const attendanceRate = effectiveWorkingDays > 0 ? Math.round((presentCount / effectiveWorkingDays) * 100) : 0
  const isPresentToday = Boolean(todayRecord?.checkInTime)
  const isCheckedOutToday = Boolean(todayRecord?.checkOutTime) || (isPresentToday && isPastShiftEnd)
  const todayLate = useMemo(() => {
    return getAttendanceLateInfo(todayRecord, officeTiming)
  }, [todayRecord, officeTiming])

  // Greeting based on hour
  const greeting = useMemo(() => {
    const hr = new Date().getHours()
    if (hr < 12) return 'Good Morning,'
    if (hr < 17) return 'Good Afternoon,'
    return 'Good Evening,'
  }, [])

  const employeeName = profile?.name || user?.displayName || user?.email?.split('@')[0] || 'Rahul Sharma'
  const employeeRole = profile?.role || profile?.designation || 'Software Developer'

  // Today date formatted
  const formattedToday = useMemo(() => {
    const d = new Date()
    const options = { day: 'numeric', month: 'short', year: 'numeric' }
    return d.toLocaleDateString('en-GB', options)
  }, [])

  const dayOfWeek = useMemo(() => {
    return new Date().toLocaleDateString('en-US', { weekday: 'Friday' ? 'long' : 'short' })
  }, [])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Unified Professional Blue & White Native App Header Bar */}
      <div
        style={{
          background: 'repeating-linear-gradient(45deg, rgba(255, 255, 255, 0.03) 0, rgba(255, 255, 255, 0.03) 2px, transparent 2px, transparent 5px), #5E1F24',
          borderBottom: '3px solid #C9A55A',
          padding: '14px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexShrink: 0,
          boxShadow: 'none',
          borderBottomLeftRadius: 0,
          borderBottomRightRadius: 0,
          zIndex: 40
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0, flex: 1 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              background: '#FFFFFF',
              padding: 4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              border: '1.5px solid #C9A55A',
              boxShadow: 'none'
            }}
          >
            <img
              src="/softwind-logo.png"
              alt="Softwind Labs"
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: '0.66rem', fontWeight: 600, color: '#E4C98F', lineHeight: 1.25, letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              {greeting}
            </div>
            <div style={{ fontSize: '1.18rem', fontWeight: 600, color: '#FBF3E4', lineHeight: 1.2, whiteSpace: 'normal', overflow: 'visible', textOverflow: 'clip', overflowWrap: 'anywhere', fontFamily: "'Source Serif 4', Georgia, serif" }}>
              {employeeName} </div>
            <div style={{ fontSize: '0.7rem', fontWeight: 400, color: 'rgba(251, 243, 228, 0.78)', marginTop: 1, textTransform: 'capitalize' }}>
              {employeeRole} • Softwind Labs
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => setShowNotifModal(true)}
            title="Team Arrival Alerts & Activity"
            style={{
              position: 'relative',
              cursor: 'pointer',
              width: 36,
              height: 36,
              borderRadius: 4,
              background: 'transparent',
              border: '1px solid rgba(251, 243, 228, 0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FBF3E4',
              padding: 0,
              boxShadow: 'none'
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FBF3E4" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            {unreadCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: -3,
                  right: -3,
                  background: '#BC3B2C',
                  color: '#FFFFFF',
                  fontSize: '0.60rem',
                  fontWeight: 600,
                  borderRadius: 999,
                  minWidth: 17,
                  height: 17,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0 4px',
                  border: '2px solid #FFFFFF',
                  boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)'
                }}
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          <div onClick={() => onNavigate('emp_profile')} style={{ cursor: 'pointer' }} title="View Profile">
            <UserAvatar
              name={employeeName}
              photoURL={profile?.photoURL || user?.photoURL}
              size={36}
              fontSize="0.9rem"
              border="1.5px solid #C9A55A"
            />
          </div>
        </div>
      </div>

      <div className="swl-home-viewport no-scrollbar" style={{ flex: 1, overflowY: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none' }}>

        {/* Pop-up Notification Permission Card */}
        {pushPermission !== 'granted' && pushPermission !== 'unsupported' && typeof window !== 'undefined' && 'Notification' in window && (
          <div
            style={{
              margin: '0 16px 10px 16px',
              background: '#EEF2FA',
              border: '1.5px solid #C3CFEA',
              borderRadius: 12,
              padding: '10px 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <img
                src="/softwind-logo.png"
                alt="Softwind Labs Logo"
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 6,
                  objectFit: 'contain',
                  background: '#FFFFFF',
                  padding: '2px',
                  border: '1px solid #C3CFEA'
                }}
              />
              <div>
                <div style={{ fontSize: '0.74rem', fontWeight: 600, color: '#29241D' }}>
                  Enable Pop-up Alerts
                </div>
                <div style={{ fontSize: '0.62rem', color: '#6E6658' }}>
                  Get real-time arrival alerts for Softwind Labs staff
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={requestPushPermission}
              style={{
                background: '#23409A',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: 999,
                padding: '6px 12px',
                fontSize: '0.7rem',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              Allow
            </button>
          </div>
        )}

        {/* Hero Attendance Card */}
        <div className="swl-status-hero-card">
          <div className="swl-status-hero-top">
            <span style={{ fontSize: '0.78rem', fontWeight: 500, color: '#544D41' }}>
              Today, {formattedToday}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', color: '#6E6658', fontWeight: 600 }}>
              <span>{dayOfWeek}</span>
              <span style={{ color: '#9B9282' }}></span>
            </div>
          </div>

          <div className="swl-status-hero-badge-row" style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '8px 0', flexWrap: 'wrap' }}>
            {isPresentToday ? (
              <>
                <div
                  className="swl-green-check-circle"
                  style={{
                    background: todayLate.isLate ? '#E9E1F5' : '#EDF5EF',
                    color: todayLate.isLate ? '#5B3E9E' : '#2F7D4B',
                    border: todayLate.isLate ? '1.5px solid #D4C5EB' : '1.5px solid #BAD7C2',
                    width: 30,
                    height: 30,
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '13px',
                    fontWeight: 600,
                    flexShrink: 0
                  }}
                >
                  {todayLate.isLate ? <Glyph k="timer" /> : '✓'}
                </div>
                <span className="swl-hero-status-text" style={{ fontSize: '1.02rem', fontWeight: 600, color: todayLate.isLate ? '#4A3282' : '#1E1A14', wordBreak: 'break-word' }}>
                  {isCheckedOutToday
                    ? (todayLate.isLate ? `Shift Completed (Late${todayLate.lateText ? ' +' + todayLate.lateText : ''})` : 'Shift Completed')
                    : (todayLate.isLate ? `You are Present (Late${todayLate.lateText ? ' +' + todayLate.lateText : ''})` : 'You are Present')}
                </span>
              </>
            ) : (
              <>
                <div
                  className="swl-green-check-circle"
                  style={{
                    background: '#E9E1F5',
                    color: '#5B3E9E',
                    border: '1.5px solid #D4C5EB',
                    width: 30,
                    height: 30,
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '13px',
                    flexShrink: 0
                  }}
                >
                  <Glyph k="timer" />
                </div>
                <span className="swl-hero-status-text" style={{ fontSize: '1.02rem', fontWeight: 600, color: '#1E1A14', wordBreak: 'break-word' }}>
                  Not Checked In Yet
                </span>
              </>
            )}
          </div>

          <div className="swl-hero-hours" style={{ display: 'flex', flexDirection: 'column', gap: 4, margin: '4px 0 0 0' }}>
            <div style={{ fontSize: '0.80rem', color: '#3A342B', fontWeight: 600, wordBreak: 'break-word' }}>
              {isPresentToday
                ? `Punch Time: In ${formatTime(todayRecord.checkInTime)}${isCheckedOutToday ? ` • Out ${formatTime(todayRecord?.checkOutTime || new Date(`${todayKey}T18:00:00`))}` : ' (Ongoing)'}`
                : `Working Hours: ${formatTime24to12(officeTiming?.startTime || '09:00')} - ${formatTime24to12(officeTiming?.endTime || '18:00')}`}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#6E6658', fontWeight: 400, wordBreak: 'break-word', lineHeight: 1.4 }}>
              Office Shift: {formatTime24to12(officeTiming?.startTime || '09:00')} – {formatTime24to12(officeTiming?.endTime || '18:00')} • Late after {officeCutoffStr}
            </div>
          </div>

          {/* Today's In/Out Verified Selfies */}
          {isPresentToday && (
            <div style={{
              marginTop: 10,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderTop: '1px solid #F3EDDF',
              paddingTop: 8
            }}>
              <span style={{ fontSize: '0.70rem', color: '#6E6658', fontWeight: 500 }}>
                Verified Punch Selfies:
              </span>
              <SelfiePairThumbs
                inUrl={todayRecord?.checkInSelfieUrl || todayRecord?.checkInPhotoUrl || todayRecord?.selfieUrl}
                outUrl={todayRecord?.checkOutSelfieUrl || todayRecord?.checkOutPhotoUrl}
                onViewSelfie={onViewSelfie}
                date={todayRecord?.date || todayKey}
                name={employeeName}
                inLoc={todayRecord?.checkInLocation}
                outLoc={todayRecord?.checkOutLocation}
                inTime={todayRecord?.checkInTime ? formatTime(todayRecord.checkInTime) : ''}
                outTime={todayRecord?.checkOutTime ? formatTime(todayRecord.checkOutTime) : ''}
                size={28}
              />
            </div>
          )}
        </div>

        {/* 2 Quick Punch Cards */}
        <div className="swl-punch-cards-row">
          {/* Check In Card */}
          <div
            className="swl-punch-card"
            style={{ cursor: isPresentToday ? 'default' : 'pointer' }}
            onClick={() => {
              if (isPresentToday) {
                onNavigate('emp_checkin', true, { punchMode: 'status' })
              } else {
                onNavigate('emp_checkin', true, { punchMode: 'checkin' })
              }
            }}
          >
            <div className={`swl-punch-icon ${isPresentToday ? 'in' : 'in'}`}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </div>
            <div className="swl-punch-title">Check In</div>
            <div className={`swl-punch-sub ${isPresentToday ? (todayLate.isLate ? 'late' : 'done') : 'pending'}`}>
              {isPresentToday ? `${formatTime(todayRecord.checkInTime)} (${todayLate.isLate ? `Late +${todayLate.lateText}` : 'Done'})` : 'Tap to Punch In'}
            </div>
          </div>

          {/* Check Out Card */}
          <div
            className="swl-punch-card"
            style={{ cursor: isPresentToday && !isCheckedOutToday ? 'pointer' : 'default' }}
            onClick={() => {
              if (!isPresentToday) {
                alert('You have not checked in yet. Please punch Check-In first.')
                return
              }
              if (isCheckedOutToday) {
                onNavigate('emp_checkin', true, { punchMode: 'status' })
                return
              }
              onNavigate('emp_checkin', true, { punchMode: 'checkout' })
            }}
          >
            <div className={`swl-punch-icon ${isCheckedOutToday ? 'in' : 'out'}`}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <circle cx="12" cy="12" r="10"/>
                <polyline points="12 6 12 12 16 14"/>
              </svg>
            </div>
            <div className="swl-punch-title">Check Out</div>
            <div className={`swl-punch-sub ${isCheckedOutToday ? 'done' : 'pending'}`}>
              {isCheckedOutToday ? `${formatTime(todayRecord?.checkOutTime || new Date(`${todayKey}T18:00:00`))} Done` : (isPresentToday ? 'Tap to Punch Out' : 'Not Yet')}
            </div>
          </div>
        </div>

        {/* Monthly Summary */}
        <div className="swl-summary-card">
          <div className="swl-summary-title">Monthly Summary</div>
          <div className="swl-donut-row">
            <div className="swl-donut-container">
              <svg className="swl-donut-svg" viewBox="0 0 36 36">
                <path
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="#E6DCC8"
                  strokeWidth="3.8"
                />
                <path
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="#2F7D4B"
                  strokeWidth="3.8"
                  strokeDasharray={`${Math.min(100, Math.max(0, attendanceRate))}, 100`}
                />
              </svg>
              <div className="swl-donut-center-text">{presentCount}/{effectiveWorkingDays || 26}</div>
            </div>
            <div className="swl-donut-legend">
              <div className="swl-legend-row"><span className="swl-dot green"></span> Present {presentCount}</div>
              <div className="swl-legend-row"><span className="swl-dot yellow"></span> Late {lateCount}</div>
              <div className="swl-legend-row"><span className="swl-dot red"></span> Absent {absentCount}</div>
            </div>
          </div>
          <div
            className="swl-view-details-link"
            style={{ cursor: 'pointer' }}
            onClick={() => onNavigate('emp_history')}
          >
            View Details &gt;
          </div>
        </div>

        {/* 👥 Team Attendance Arrivals Today */}
        <div style={{ margin: '14px 16px 6px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#1E1A14' }}>
            Team Attendance ({teamToday.length})
          </div>
          <span
            style={{ fontSize: '0.68rem', color: '#23409A', fontWeight: 600, cursor: 'pointer' }}
            onClick={() => onNavigate('emp_history')}
            title="View Full Team Attendance History"
          >
            All Team Records &gt;
          </span>
        </div>

        <div style={{ margin: '0 16px', display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 16 }}>
          {teamToday.length === 0 ? (
            <div style={{ background: '#FFFFFF', border: '1px dashed #D3C6AC', borderRadius: 12, padding: '14px', textAlign: 'center', fontSize: '0.72rem', color: '#9B9282' }}>
              No colleagues have punched in yet today.
            </div>
          ) : (
            teamToday.map((member) => {
              const inUrl = member.checkInSelfieUrl || member.checkInPhotoUrl || member.selfieUrl
              const outUrl = member.checkOutSelfieUrl || member.checkOutPhotoUrl
              const loc = member.checkInLocation || member.location
              return (
                <div key={member.id} className="swl-punch-feed-card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {inUrl || outUrl ? (
                      <SelfiePairThumbs
                        inUrl={inUrl}
                        outUrl={outUrl}
                        onViewSelfie={onViewSelfie}
                        date={member.date}
                        name={member.name}
                        inLoc={member.checkInLocation}
                        outLoc={member.checkOutLocation}
                        inTime={member.checkInTime ? formatTime(member.checkInTime) : ''}
                        outTime={member.checkOutTime ? formatTime(member.checkOutTime) : ''}
                        size={34}
                      />
                    ) : (
                      <UserAvatar
                        name={member.name}
                        photoURL={member.photoURL}
                        size={34}
                        fontSize="0.75rem"
                      />
                    )}
                    <div>
                      <p style={{ margin: '0 0 2px 0', fontSize: '0.78rem', fontWeight: 600, color: '#1E1A14' }}>
                        {member.name || 'Teammate'}
                      </p>
                      <p style={{ margin: 0, fontSize: '0.66rem', color: '#6E6658' }}>
                        In: {member.checkInTime ? formatTime(member.checkInTime) : '--'}
                        {member.checkOutTime ? ` • Out: ${formatTime(member.checkOutTime)}` : ''}
                      </p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                    {(() => {
                      const memberLate = getAttendanceLateInfo(member, officeTiming)
                      return (
                        <span className={`swl-badge-pill ${memberLate.isLate ? 'yellow' : 'green'}`}>
                          {memberLate.isLate
                            ? (member.checkOutTime ? 'Out (Late)' : `Late${memberLate.lateText ? ' (+' + memberLate.lateText + ')' : ''}`)
                            : (member.checkOutTime ? 'Out' : 'Present')}
                        </span>
                      )
                    })()}
                    <LocationBtn location={loc} />
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Arrival Notifications Modal */}
      {showNotifModal && (
        <LiveArrivalsModal
          onClose={() => setShowNotifModal(false)}
          onViewSelfie={onViewSelfie}
        />
      )}

      {/* Bottom Nav */}
      <div className="swl-mobile-nav">
        <div className="swl-nav-item active" onClick={() => onNavigate('emp_home')}>
          <Icons.Home active={true} />
          <span>Home</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('emp_history')}>
          <Icons.Attendance active={false} />
          <span>Attendance</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('emp_leave')}>
          <Icons.Leave active={false} />
          <span>Leave</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('emp_profile')}>
          <Icons.Profile active={false} />
          <span>Profile</span>
        </div>
      </div>
    </div>
  )
}

/* =========================================================================
   3. LIVE CHECK-IN SCREEN (SCREEN 4) - CAMERA, GPS & GEOFENCE PUNCH
   ========================================================================= */
function LiveCheckInScreen({ onNavigate, officeConfig, officeTiming, punchMode = 'auto' }) {
  const { user, profile } = useAuth()
  const { triggerArrivalAlert } = useNotifications()
  const todayKey = todayDateKey()

  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [cameraActive, setCameraActive] = useState(false)
  const [photoUrl, setPhotoUrl] = useState(null)
  const [todayDoc, setTodayDoc] = useState(null)
  const [gpsLocation, setGpsLocation] = useState(null)
  const [gpsLocked, setGpsLocked] = useState(false)
  const [gpsLoading, setGpsLoading] = useState(false)
  const [gpsError, setGpsError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [successMsg, setSuccessMsg] = useState('')

  const [faceDetected, setFaceDetected] = useState(false)
  const [countdown, setCountdown] = useState(null)
  const [autoCaptured, setAutoCaptured] = useState(false)

  // Checkout Mode: true when punchMode is 'checkout' or employee toggles checkout
  const [checkoutMode, setCheckoutMode] = useState(() => punchMode === 'checkout')

  // 1. Listen for today's record
  useEffect(() => {
    if (!user?.uid || !isFirebaseConfigured || !db) return
    const q = query(
      collection(db, 'attendance'),
      where('uid', '==', user.uid),
      where('date', '==', todayKey)
    )
    const unsub = onSnapshot(q, (snap) => {
      if (!snap.empty) {
        const docData = { id: snap.docs[0].id, ...snap.docs[0].data() }
        setTodayDoc(docData)
        if (docData.checkInTime && !docData.checkOutTime) {
          autoResolveRecordIfPastShiftEnd(docData, officeTiming)
        }
      } else {
        setTodayDoc(null)
      }
    })
    return () => unsub()
  }, [user?.uid, todayKey, officeTiming])

  const nowMins = new Date().getHours() * 60 + new Date().getMinutes()
  const [endH, endM] = (officeTiming?.endTime || '18:00').split(':').map(Number)
  const cutoffMins = (isNaN(endH) ? 18 : endH) * 60 + (isNaN(endM) ? 0 : endM)
  const isPastCutoff = nowMins >= cutoffMins

  const hasCheckedIn = Boolean(todayDoc?.checkInTime)
  const hasCheckedOut = Boolean(todayDoc?.checkOutTime) || (hasCheckedIn && isPastCutoff)
  const isShiftDone = hasCheckedIn && hasCheckedOut
  const isShiftActive = hasCheckedIn && !hasCheckedOut
  const isCheckout = isShiftActive && (punchMode === 'checkout' || checkoutMode)

  // 2. Start Camera Feed (reusable for initial mount & instant retake)
  const startCamera = useCallback(async () => {
    try {
      const currentStream = streamRef.current
      const isTrackActive = currentStream && currentStream.getVideoTracks().some(t => t.readyState === 'live')
      let stream = currentStream

      if (!isTrackActive) {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 1280 },
            height: { ideal: 720 }
          },
          audio: false
        })
        streamRef.current = stream
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream
        try {
          await videoRef.current.play()
        } catch (_) {}
      }
      setCameraActive(true)
    } catch (err) {
      console.warn('Camera stream warning:', err)
      if (profile?.photoURL || user?.photoURL) {
        setPhotoUrl(profile?.photoURL || user?.photoURL)
      }
    }
  }, [profile?.photoURL, user?.photoURL])

  // Stop camera feed and release hardware camera sensor
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraActive(false)
    setFaceDetected(false)
    setCountdown(null)
  }, [])

  // Camera is needed when checking in (!hasCheckedIn) or checking out (isCheckout)
  const isCameraNeeded = (!hasCheckedIn || isCheckout) && !isShiftDone && !successMsg

  useEffect(() => {
    if (isCameraNeeded) {
      startCamera()
    } else {
      stopCamera()
    }
    return () => {
      stopCamera()
    }
  }, [isCameraNeeded, startCamera, stopCamera])

  // 2b. REAL Face Detection loop - only detects when an actual human face is present
  useEffect(() => {
    if (!isCameraNeeded || !cameraActive || photoUrl || !videoRef.current) return
    let active = true

    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 64
    const ctx = canvas.getContext('2d', { willReadFrequently: true })

    let nativeDetector = null
    if ('FaceDetector' in window) {
      try {
        nativeDetector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 })
      } catch (_) {}
    }

    const checkInterval = setInterval(async () => {
      if (!active || !videoRef.current || videoRef.current.readyState < 2) return

      try {
        if (nativeDetector) {
          const faces = await nativeDetector.detect(videoRef.current)
          if (!active) return
          if (faces && faces.length > 0) {
            const b = faces[0].boundingBox
            const vw = videoRef.current.videoWidth || 480
            const vh = videoRef.current.videoHeight || 480
            if (b.width > vw * 0.15 && b.height > vh * 0.15) {
              setFaceDetected(true)
              return
            }
          }
          setFaceDetected(false)
          return
        }

        // Real Canvas Skin Tone & Facial Contrast Model
        ctx.drawImage(videoRef.current, 0, 0, 64, 64)
        const frameData = ctx.getImageData(0, 0, 64, 64).data
        let skinCount = 0
        let totalLuma = 0
        const total = 64 * 64
        const lumas = []

        for (let i = 0; i < frameData.length; i += 4) {
          const r = frameData[i]
          const g = frameData[i + 1]
          const b = frameData[i + 2]
          const luma = 0.299 * r + 0.587 * g + 0.114 * b
          totalLuma += luma
          lumas.push(luma)

          // YCbCr skin model
          const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b
          const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b

          if (cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173 && r > 50 && r > g && g > b) {
            skinCount++
          }
        }

        const avgLuma = totalLuma / total
        let variance = 0
        for (let i = 0; i < lumas.length; i++) {
          variance += Math.pow(lumas[i] - avgLuma, 2)
        }
        const stdDev = Math.sqrt(variance / total)
        const skinRatio = skinCount / total

        // A face centered in lens has 20%-85% skin pixels with facial contrast (eyes, brows, mouth)
        const isFacePresent = skinRatio >= 0.20 && skinRatio <= 0.85 && stdDev > 16 && avgLuma > 35 && avgLuma < 245

        if (active) {
          setFaceDetected(isFacePresent)
        }
      } catch (e) {
        // Safe check
      }
    }, 350)

    return () => {
      active = false
      clearInterval(checkInterval)
    }
  }, [isCameraNeeded, cameraActive, photoUrl])

  // 2c. 3-Second Countdown & Auto-Capture for BOTH Check-In and Check-Out when Face is in frame
  useEffect(() => {
    if (!isCameraNeeded || photoUrl) {
      setCountdown(null)
      return
    }

    // Cancel countdown immediately if face is NOT in frame
    if (!faceDetected) {
      if (!autoCaptured) {
        setCountdown(null)
      }
      return
    }

    // Face detected: initiate countdown
    if (faceDetected && !autoCaptured && countdown === null) {
      setCountdown(3)
      return
    }

    if (countdown !== null && countdown > 0) {
      const timer = setTimeout(() => {
        setCountdown((prev) => (prev > 0 ? prev - 1 : 0))
      }, 1000)
      return () => clearTimeout(timer)
    } else if (countdown === 0) {
      handleSnapPhoto()
      setAutoCaptured(true)
      setCountdown(null)
    }
  }, [isCameraNeeded, faceDetected, countdown, photoUrl, autoCaptured])

  // 3. Acquire GPS Location with resilient iOS/Android fallback & continuous watch
  const fetchGpsLocation = useCallback((isRetry = false) => {
    setGpsLoading(true)
    if (isRetry) {
      setGpsError('')
    }
    getCurrentGpsCoordinates()
      .then((coords) => {
        setGpsLocation(coords)
        setGpsLocked(true)
        setGpsError('')
        setGpsLoading(false)
      })
      .catch((err) => {
        console.warn('GPS location note:', err)
        setGpsLocked(false)
        setGpsLoading(false)
        const isIOS = typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
        let msg = 'GPS location unavailable. Please grant location access.'
        if (err?.code === 1) {
          msg = isIOS
            ? 'Location access denied. On iPhone: Settings > Safari (or Chrome) > Location > select "Allow", and turn ON "Precise Location".'
            : 'Location access denied. Please allow location permissions in your browser settings.'
        } else if (err?.code === 3) {
          msg = isIOS
            ? 'GPS request timed out indoors. Ensure "Precise Location" is ON in iPhone Settings > Safari > Location, and tap Retry.'
            : 'GPS request timed out. Please tap Retry or step near a window/open area.'
        } else if (isIOS) {
          msg = 'Unable to fetch iPhone location. Ensure "Precise Location" is enabled in Settings > Safari > Location.'
        }
        setGpsError(msg)
      })
  }, [])

  useEffect(() => {
    fetchGpsLocation(false)

    // Watch position continuously so indoors or slow satellite fixes resolve automatically
    const unwatch = watchGpsCoordinates(
      (coords) => {
        setGpsLocation(coords)
        setGpsLocked(true)
        setGpsError('')
        setGpsLoading(false)
      },
      (err) => {
        console.warn('watchGpsCoordinates warning:', err)
      }
    )

    return () => {
      unwatch()
    }
  }, [fetchGpsLocation])

  // 4. Geofence Check
  const geofence = useMemo(() => {
    return checkGeofence(gpsLocation, officeConfig)
  }, [gpsLocation, officeConfig])

  // Office Geofence is active if latitude/longitude is configured
  const isOfficeGeofenceConfigured = Boolean(
    (officeConfig?.latitude != null && officeConfig?.longitude != null) ||
    officeConfig?.isConfigured ||
    geofence?.isConfigured
  )

  // Strictly block when office geofence is active and location is outside allowed radius
  const isOutsideGeofence = Boolean(
    isOfficeGeofenceConfigured && geofence && !geofence.isAllowed
  )

  /**
   * Capture a crisp, center-cropped, mirrored 720x720 selfie with a clean natural lighting filter.
   * Caps each photo to <= 140KB so 5 stored copies (3 check-in + 2 check-out) stay safely under Firestore's 1MB limit.
   */
  function captureCleanSelfie(videoEl) {
    const drawAtSize = (targetSize) => {
      const canvas = document.createElement('canvas')
      canvas.width = targetSize
      canvas.height = targetSize
      const ctx = canvas.getContext('2d')

      const vw = videoEl.videoWidth || targetSize
      const vh = videoEl.videoHeight || targetSize
      const side = Math.min(vw, vh)
      const sx = (vw - side) / 2
      const sy = (vh - side) / 2

      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.translate(targetSize, 0)
      ctx.scale(-1, 1)
      if ('filter' in ctx) {
        ctx.filter = 'brightness(1.05) contrast(1.04) saturate(1.08)'
      }
      ctx.drawImage(videoEl, sx, sy, side, side, 0, 0, targetSize, targetSize)
      if ('filter' in ctx) {
        ctx.filter = 'none'
      }
      return canvas
    }

    const MAX_BYTES = 140000
    const canvas720 = drawAtSize(720)
    for (const q of [0.88, 0.80, 0.72]) {
      const url = canvas720.toDataURL('image/jpeg', q)
      if (url.length <= MAX_BYTES) return url
    }

    const canvas540 = drawAtSize(540)
    return canvas540.toDataURL('image/jpeg', 0.78)
  }

  // Capture Photo (Mirrored to match natural selfie orientation)
  function handleSnapPhoto() {
    if (videoRef.current && cameraActive) {
      const dataUrl = captureCleanSelfie(videoRef.current)
      setPhotoUrl(dataUrl)
    } else {
      if (profile?.photoURL || user?.photoURL) {
        setPhotoUrl(profile?.photoURL || user?.photoURL)
      }
    }
    setCountdown(null)
  }

  function handleRetakePhoto() {
    setPhotoUrl(null)
    setAutoCaptured(false)
    setFaceDetected(false)
    setCountdown(null)
    if (videoRef.current) {
      if (streamRef.current && streamRef.current.getVideoTracks().some(t => t.readyState === 'live')) {
        if (videoRef.current.srcObject !== streamRef.current) {
          videoRef.current.srcObject = streamRef.current
        }
        videoRef.current.play().catch(() => {})
        setCameraActive(true)
      } else {
        startCamera()
      }
    } else {
      startCamera()
    }
  }

  // Confirm Punch Action
  async function handleConfirmPunch() {
    if (submitting) return
    if (isShiftDone) return
    // Guard: Prevent any accidental checkout if user is not in checkout mode
    if (isShiftActive && !isCheckout) return
    if (profile?.status === 'disabled' || profile?.disabled) {
      alert('Your employee account has been deactivated by the administrator. Clock-in is disabled.')
      return
    }

    // STRICT 1 PHONE = 1 EMPLOYEE DEVICE BINDING CHECK
    // Checks both Device UUID and immutable Hardware Model ID (which survives Chrome data clears!)
    const curDev = getDeviceDetails()
    const currentDeviceId = curDev.deviceId
    const currentDeviceName = curDev.deviceName
    const currentHardwareId = curDev.hardwareModelId

    const isBound = Boolean(profile?.boundDeviceId || profile?.boundHardwareModelId || profile?.boundDeviceFingerprint)
    if (isBound) {
      const matchUuid = Boolean(profile?.boundDeviceId && profile.boundDeviceId === currentDeviceId)
      const matchHardware = Boolean(
        (profile?.boundHardwareModelId && profile.boundHardwareModelId === currentHardwareId) ||
        (profile?.boundDeviceFingerprint && profile.boundDeviceFingerprint === currentHardwareId)
      )
      const matchBrandModel = Boolean(
        !profile?.boundHardwareModelId &&
        profile?.boundDeviceName &&
        profile.boundDeviceName === currentDeviceName
      )

      if (!matchUuid && !matchHardware && !matchBrandModel) {
        alert(`Device Restricted: Your account is locked to your registered mobile phone [${profile.boundDeviceName || profile.boundPhoneModel || 'Registered Phone'}]. Punching from an unauthorized phone or computer is strictly blocked.`)
        return
      }
    }

    // STRICT GEOFENCE ENFORCEMENT: Block punch if outside office radius!
    if (!gpsLocation || !gpsLocked) {
      alert('Location Required: Please enable your device GPS location to verify office proximity before punching.')
      return
    }

    const liveGeofence = checkGeofence(gpsLocation, officeConfig)
    const isLiveBlocked = Boolean(
      isOfficeGeofenceConfigured && liveGeofence && !liveGeofence.isAllowed
    )

    if (isLiveBlocked || isOutsideGeofence) {
      const dist = liveGeofence?.distanceMeters ?? geofence?.distanceMeters ?? 'unknown'
      const rad = liveGeofence?.allowedRadius ?? geofence?.allowedRadius ?? 100
      alert(`Attendance Blocked: You are currently ${dist}m away from the office premise. Punch is strictly restricted to within ${rad}m of the office location.`)
      return
    }

    setSubmitting(true)

    // Ensure photo captured
    let finalPhoto = photoUrl
    if (!finalPhoto) {
      if (videoRef.current && cameraActive) {
        finalPhoto = captureCleanSelfie(videoRef.current)
        setPhotoUrl(finalPhoto)
      } else if (profile?.photoURL || user?.photoURL) {
        finalPhoto = profile?.photoURL || user?.photoURL
        setPhotoUrl(finalPhoto)
      } else {
        alert('Live camera selfie is required to punch attendance. Please ensure camera access is enabled.')
        setSubmitting(false)
        return
      }
    }

    try {
      const isCheckOut = Boolean(todayDoc?.checkInTime && !todayDoc?.checkOutTime)
      const punchNow = new Date()
      const lateCalc = isCheckOut ? { isLate: false, lateMinutes: 0, lateText: '' } : checkIsPunchLate(punchNow, officeTiming)

      if (isFirebaseConfigured && db && user?.uid) {
        if (todayDoc) {
          // Check-Out: update with checkOutPhotoUrl AND checkOutSelfieUrl
          await updateDoc(doc(db, 'attendance', todayDoc.id), {
            checkOutTime: serverTimestamp(),
            checkOutPhotoUrl: finalPhoto,
            checkOutSelfieUrl: finalPhoto,
            checkOutLocation: gpsLocation || null,
            checkOutDeviceId: currentDeviceId,
            checkOutDeviceName: currentDeviceName,
            status: 'completed'
          })
        } else {
          // Check-In: record with checkInPhotoUrl, checkInSelfieUrl, selfieUrl, and late status
          await addDoc(collection(db, 'attendance'), {
            uid: user.uid,
            name: profile?.name || user.displayName || user.email?.split('@')[0] || 'Employee',
            email: user.email || '',
            date: todayKey,
            month: monthKey(),
            checkInTime: serverTimestamp(),
            checkInPhotoUrl: finalPhoto,
            checkInSelfieUrl: finalPhoto,
            selfieUrl: finalPhoto,
            checkInLocation: gpsLocation || null,
            deviceId: currentDeviceId,
            deviceName: currentDeviceName,
            checkOutTime: null,
            checkOutPhotoUrl: null,
            checkOutSelfieUrl: null,
            isLate: lateCalc.isLate,
            lateMinutes: lateCalc.lateMinutes,
            status: lateCalc.isLate ? 'late' : 'present',
            createdAt: serverTimestamp()
          })
        }

        // Auto-heal device binding on punch: if not bound yet or needs hardware ID
        if (!isBound && user?.uid) {
          updateDoc(doc(db, 'users', user.uid), {
            boundDeviceId: currentDeviceId,
            boundHardwareModelId: currentHardwareId,
            boundDeviceFingerprint: currentHardwareId,
            boundDeviceName: currentDeviceName,
            boundPhoneModel: curDev.phoneModel,
            boundAt: serverTimestamp()
          }).catch(() => {})
        } else if ((!profile?.boundHardwareModelId || profile.boundDeviceId !== currentDeviceId) && user?.uid) {
          updateDoc(doc(db, 'users', user.uid), {
            boundDeviceId: currentDeviceId,
            boundHardwareModelId: currentHardwareId,
            boundDeviceFingerprint: currentHardwareId,
            boundDeviceName: currentDeviceName,
            boundPhoneModel: curDev.phoneModel
          }).catch(() => {})
        }
      }

      stopCamera()
      playPunchChime()
      if (isCheckOut) {
        setSuccessMsg('✓ Check-Out Confirmed! Shift Completed.')
      } else if (lateCalc.isLate) {
        setSuccessMsg(`✓ Check-In Confirmed! (Marked Late: +${lateCalc.lateText})`)
      } else {
        setSuccessMsg('✓ Check-In Confirmed! (On Time)')
      }

      try {
        if (triggerArrivalAlert) {
          triggerArrivalAlert({
            type: isCheckOut ? 'out' : 'in',
            name: profile?.name || user?.displayName || user?.email?.split('@')[0] || 'Employee',
            time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
            photoUrl: finalPhoto,
            docId: todayDoc?.id || 'live-punch',
            isSelf: true,
            isLate: lateCalc.isLate,
            lateMinutes: lateCalc.lateMinutes,
            lateText: lateCalc.lateText
          })
        }
      } catch (_) {}

      setTimeout(() => {
        onNavigate('emp_home')
      }, 1200)
    } catch (err) {
      console.error('Punch save error:', err)
      alert('Error confirming punch: ' + (err.message || 'Please retry.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <div className="no-scrollbar" style={{ flex: 1, overflowY: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        <div className="swl-screen-top-nav">
          <button className="swl-nav-back-btn" onClick={() => onNavigate('emp_home')}>
            <Icons.BackArrow />
          </button>
          <span>
            {isShiftDone
              ? 'Shift Completed'
              : (isShiftActive ? 'Check Out' : 'Check In')}
          </span>
          <div style={{ width: 18 }} />
        </div>

        {/* STATE 1: SHIFT FULLY COMPLETED TODAY */}
        {isShiftDone && (
          <div style={{ padding: '24px 16px', textAlign: 'center' }}>
            <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#EDF5EF', color: '#2F7D4B', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', margin: '0 auto 12px' }}>
              ✓
            </div>
            <h3 style={{ margin: '0 0 6px 0', fontSize: '1.1rem', fontWeight: 600, color: '#1E1A14' }}>
              Shift Completed Today
            </h3>
            <p style={{ margin: '0 0 16px 0', fontSize: '0.75rem', color: '#6E6658' }}>
              Both Check-In and Check-Out have been recorded for {todayKey}.
            </p>

            <div style={{ background: '#FFFFFF', border: '1px solid #E6DCC8', borderRadius: 12, padding: '16px', display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center' }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '0.65rem', color: '#6E6658', fontWeight: 500 }}>CHECK IN</div>
                  <div style={{ fontSize: '0.9rem', color: '#1E1A14', fontWeight: 600, marginTop: 2 }}>
                    {formatTime(todayDoc.checkInTime)}
                  </div>
                  {(todayDoc.checkInSelfieUrl || todayDoc.checkInPhotoUrl) && (
                    <img
                      src={todayDoc.checkInSelfieUrl || todayDoc.checkInPhotoUrl}
                      alt="In Selfie"
                      style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover', border: '2px solid #2F7D4B', marginTop: 6 }}
                    />
                  )}
                </div>

                <div style={{ width: 1, height: 40, background: '#E6DCC8' }} />

                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '0.65rem', color: '#6E6658', fontWeight: 500 }}>CHECK OUT</div>
                  <div style={{ fontSize: '0.9rem', color: '#1E1A14', fontWeight: 600, marginTop: 2 }}>
                    {formatTime(todayDoc.checkOutTime)}
                  </div>
                  {(todayDoc.checkOutSelfieUrl || todayDoc.checkOutPhotoUrl) && (
                    <img
                      src={todayDoc.checkOutSelfieUrl || todayDoc.checkOutPhotoUrl}
                      alt="Out Selfie"
                      style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover', border: '2px solid #6E4BAE', marginTop: 6 }}
                    />
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('emp_home')}
              style={{
                width: '100%',
                padding: '12px',
                background: '#23409A',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: 12,
                fontWeight: 500,
                fontSize: '0.82rem',
                cursor: 'pointer'
              }}
            >
              Return to Home Dashboard
            </button>
          </div>
        )}

        {/* STATE 2: ALREADY CHECKED IN (Active Shift in Progress, Camera is OFF) */}
        {isShiftActive && !checkoutMode && (
          <div style={{ padding: '16px' }}>
            <div style={{
              background: '#EDF5EF',
              border: '1.5px solid #8DBB9B',
              borderRadius: 12,
              padding: '20px 16px',
              textAlign: 'center',
              boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)'
            }}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: '#23683D',
                color: '#FFFFFF',
                padding: '4px 12px',
                borderRadius: 999,
                fontSize: '0.72rem',
                fontWeight: 600,
                marginBottom: 14
              }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#FFFFFF', display: 'inline-block' }} />
                Active Shift in Progress
              </div>

              <div style={{ position: 'relative', width: 84, height: 84, margin: '0 auto 12px' }}>
                {(todayDoc.checkInSelfieUrl || todayDoc.checkInPhotoUrl) ? (
                  <img
                    src={todayDoc.checkInSelfieUrl || todayDoc.checkInPhotoUrl}
                    alt="Check-In Selfie"
                    style={{
                      width: 84,
                      height: 84,
                      borderRadius: '50%',
                      objectFit: 'cover',
                      border: '3px solid #23683D',
                      boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)'
                    }}
                  />
                ) : (
                  <div style={{
                    width: 84,
                    height: 84,
                    borderRadius: '50%',
                    background: '#FFFFFF',
                    border: '3px solid #23683D',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '2rem'
                  }}>
                    <Glyph k="user" />
                  </div>
                )}
                <span style={{
                  position: 'absolute',
                  bottom: 2,
                  right: 2,
                  background: '#23683D',
                  color: '#FFFFFF',
                  borderRadius: '50%',
                  width: 22,
                  height: 22,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.65rem',
                  border: '2px solid #FFFFFF'
                }}>
                  ✓
                </span>
              </div>

              <h3 style={{ margin: '0 0 4px 0', fontSize: '1.05rem', fontWeight: 600, color: '#11351F' }}>
                You are Clocked In
              </h3>
              <div style={{ fontSize: '0.82rem', color: '#164428', fontWeight: 500 }}>
                In at {formatTime(todayDoc.checkInTime)}
                <span style={{
                  marginLeft: 6,
                  fontSize: '0.66rem',
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: todayDoc.isLate ? '#E9E1F5' : '#DCEBE0',
                  color: todayDoc.isLate ? '#3B2867' : '#164428',
                  fontWeight: 600
                }}>
                  {todayDoc.isLate ? `Late (+${todayDoc.lateMinutes}m)` : 'On Time'}
                </span>
              </div>

              <div style={{
                marginTop: 14,
                background: 'rgba(255, 255, 255, 0.88)',
                backdropFilter: 'blur(4px)',
                borderRadius: 12,
                padding: '10px 12px',
                fontSize: '0.74rem',
                color: '#3A342B',
                lineHeight: 1.45
              }}>
                <Glyph k="shield" /> <strong>Attendance Safely Logged:</strong> Your morning check-in and selfie are verified in the cloud. You do NOT need to take any more photos until you leave for the day.
              </div>
            </div>

            {/* Actions: Home vs Punch Out */}
            <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                type="button"
                onClick={() => onNavigate('emp_home')}
                style={{
                  width: '100%',
                  padding: '12px',
                  background: '#EEF2FA',
                  color: '#23409A',
                  border: '1.5px solid #C3CFEA',
                  borderRadius: 12,
                  fontWeight: 500,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6
                }}
              >
                <Icons.BackArrow />
                Return to Home Dashboard
              </button>

              <button
                type="button"
                onClick={() => setCheckoutMode(true)}
                style={{
                  width: '100%',
                  padding: '12px',
                  background: '#F4F0FA',
                  color: '#4A3282',
                  border: '1.5px solid #B7A0DC',
                  borderRadius: 12,
                  fontWeight: 600,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6
                }}
              >
                Check Out Now
              </button>
            </div>
          </div>
        )}

        {/* STATE 3: CAMERA PUNCH VIEW */}
        {isCameraNeeded && (
          <div>
            {/* Circular Camera Selfie Viewfinder */}
            <div style={{ textAlign: 'center', margin: '8px 0 4px 0' }}>
              <div
                className={`swl-camera-frame ${photoUrl ? 'photo-captured' : (faceDetected ? 'face-detected' : '')}`}
                style={{
                  width: 220,
                  height: 220,
                  borderRadius: '50%',
                  margin: '0 auto',
                  position: 'relative',
                  overflow: 'hidden',
                  background: '#1E1A14',
                  border: photoUrl
                    ? '4px solid #23409A'
                    : (faceDetected ? '4px solid #2F7D4B' : '4px solid #9B9282'),
                  boxShadow: photoUrl
                    ? '0 0 20px rgba(35, 64, 154, 0.4)'
                    : (faceDetected ? '0 0 28px rgba(47, 125, 75, 0.55)' : '0 4px 15px rgba(0,0,0,0.2)'),
                  transition: 'border-color 0.3s ease, box-shadow 0.3s ease'
                }}
              >
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="swl-camera-photo"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    borderRadius: '50%',
                    transform: 'scaleX(-1)',
                    WebkitTransform: 'scaleX(-1)',
                    filter: 'brightness(1.05) contrast(1.04) saturate(1.08)',
                    WebkitFilter: 'brightness(1.05) contrast(1.04) saturate(1.08)',
                    display: photoUrl ? 'none' : 'block'
                  }}
                />
                {photoUrl && (
                  <img
                    src={photoUrl}
                    alt="Captured Selfie"
                    className="swl-camera-photo"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                  />
                )}

                {/* Inner Circular Guide */}
                {!photoUrl && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 16,
                      borderRadius: '50%',
                      border: faceDetected ? '2px dashed rgba(47, 125, 75, 0.7)' : '2px dashed rgba(255, 255, 255, 0.4)',
                      pointerEvents: 'none',
                      transition: 'border-color 0.3s ease'
                    }}
                  />
                )}

                {/* 3-Second Countdown Overlay (Morning Check-In only) */}
                {!photoUrl && countdown !== null && countdown > 0 && !isShiftActive && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'rgba(30, 26, 20, 0.45)',
                      backdropFilter: 'blur(2px)',
                      borderRadius: '50%',
                      zIndex: 15,
                      pointerEvents: 'none'
                    }}
                  >
                    <div className="swl-countdown-digit">{countdown}</div>
                    <span
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        color: '#EDF5EF',
                        background: 'rgba(47, 125, 75, 0.95)',
                        padding: '2px 8px',
                        borderRadius: 999,
                        marginTop: 2
                      }}
                    >
                      Auto Snap in {countdown}s
                    </span>
                  </div>
                )}

                {/* Camera Shutter / Retake Button */}
                <button
                  type="button"
                  className="swl-cam-shutter-btn"
                  onClick={photoUrl ? handleRetakePhoto : handleSnapPhoto}
                  title={photoUrl ? 'Retake selfie' : 'Snap photo'}
                  style={{
                    position: 'absolute',
                    bottom: 8,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    width: 36,
                    height: 36,
                    borderRadius: '50%',
                    background: photoUrl ? '#6E4BAE' : (isShiftActive ? '#6E4BAE' : '#23409A'),
                    color: '#FFFFFF',
                    border: '2px solid #FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)',
                    cursor: 'pointer',
                    zIndex: 20
                  }}
                >
                  {photoUrl ? <Glyph k="refresh" /> : <Icons.Camera />}
                </button>
              </div>

              {/* Face Status Pill */}
              <div style={{ marginTop: 6, marginBottom: 6 }}>
                {photoUrl ? (
                  <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#2F7D4B', background: '#EDF5EF', border: '1px solid #BAD7C2', padding: '3px 12px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    ✓ Face Verified &amp; Captured
                  </span>
                ) : faceDetected ? (
                  <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#1C5532', background: '#DCEBE0', border: '1px solid #8DBB9B', padding: '3px 12px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    Face Detected • {countdown !== null && countdown > 0 ? `Auto Capturing in ${countdown}s` : 'Ready'}
                  </span>
                ) : (
                  <span style={{ fontSize: '0.72rem', fontWeight: 500, color: '#6E6658', background: '#F3EDDF', padding: '3px 12px', borderRadius: 999, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    Align face in circle…
                  </span>
                )}
              </div>
            </div>

            {/* Location Verified Card */}
            <div className="swl-location-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Icons.LocationPin />
                <div className="swl-loc-text-col">
                  <span className="swl-loc-title">
                    {geofence?.isAllowed ? 'Location Verified' : (gpsLocked ? 'Outside Office Geofence' : (gpsLoading ? 'Acquiring GPS Location…' : 'Locking GPS Location...'))}
                  </span>
                  <span className="swl-loc-coords">
                    {gpsLocation
                      ? `${gpsLocation.latitude.toFixed(4)}° N, ${gpsLocation.longitude.toFixed(4)}° E • ${geofence?.distanceMeters ?? 0}m away`
                      : (gpsLoading ? 'Fetching coordinates…' : (gpsError ? 'Unable to acquire location' : 'Acquiring coordinates...'))}
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {!gpsLocked && (
                  <button
                    type="button"
                    onClick={() => fetchGpsLocation(true)}
                    disabled={gpsLoading}
                    title="Retry Location Fetch"
                    style={{
                      border: '1px solid #D3C6AC',
                      background: '#FFFFFF',
                      color: '#23409A',
                      fontSize: '0.72rem',
                      fontWeight: 500,
                      padding: '4px 8px',
                      borderRadius: 6,
                      cursor: gpsLoading ? 'wait' : 'pointer'
                    }}
                  >
                    <Glyph k="refresh" /> {gpsLoading ? '…' : 'Retry'}
                  </button>
                )}
                <div
                  className="swl-gps-badge"
                  style={{
                    background: geofence?.isAllowed ? '#EDF5EF' : '#F6DCD8',
                    color: geofence?.isAllowed ? '#2F7D4B' : '#BC3B2C',
                    fontWeight: 600
                  }}
                >
                  {geofence?.isAllowed ? 'IN RANGE' : (gpsLocked ? 'OUTSIDE' : 'LOCATING')}
                </div>
              </div>
            </div>

            {/* Checklist */}
            <div className="swl-checklist">
              <div className="swl-check-item">
                <div className="swl-check-icon" style={{ background: photoUrl ? '#2F7D4B' : '#9B9282' }}>
                  {photoUrl ? '✓' : '…'}
                </div>
                <span>Selfie captured {photoUrl ? '(Verified)' : '(Pending)'}</span>
              </div>
              <div className="swl-check-item" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div className="swl-check-icon" style={{ background: gpsLocked ? '#2F7D4B' : (gpsLoading ? '#3D5AAE' : '#9B9282') }}>
                    {gpsLocked ? '✓' : (gpsLoading ? '⟳' : '…')}
                  </div>
                  <span>{gpsLocked ? 'GPS location locked' : (gpsLoading ? 'Fetching GPS coordinates…' : 'GPS location pending')}</span>
                </div>
                {!gpsLocked && (
                  <button
                    type="button"
                    onClick={() => fetchGpsLocation(true)}
                    disabled={gpsLoading}
                    style={{
                      border: 'none',
                      background: '#EEF2FA',
                      color: '#23409A',
                      fontSize: '0.72rem',
                      fontWeight: 500,
                      padding: '3px 8px',
                      borderRadius: 6,
                      cursor: gpsLoading ? 'wait' : 'pointer'
                    }}
                  >
                    Retry
                  </button>
                )}
              </div>
              <div className="swl-check-item">
                <div
                  className="swl-check-icon"
                  style={{ background: geofence?.isAllowed ? '#2F7D4B' : '#BC3B2C' }}
                >
                  {geofence?.isAllowed ? '✓' : '✕'}
                </div>
                <span>
                  {geofence?.isAllowed
                    ? `Within office premise (${geofence?.distanceMeters ?? 0}m ≤ ${geofence?.allowedRadius ?? 100}m)`
                    : `Outside premise: ${geofence?.distanceMeters ?? 0}m (Strict allowed: ${geofence?.allowedRadius ?? 100}m)`}
                </span>
              </div>
            </div>

            {/* Outside Geofence Warning Box */}
            {isOutsideGeofence && (
              <div style={{
                background: '#FBEEEC',
                border: '1.5px solid #DF8E82',
                borderRadius: 10,
                padding: '10px 12px',
                margin: '10px 16px 0',
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                color: '#711F16'
              }}>
                <span style={{ fontSize: '1.2rem', lineHeight: 1 }}><Glyph k="block" /></span>
                <div style={{ fontSize: '0.72rem', lineHeight: 1.4 }}>
                  <strong style={{ display: 'block', fontSize: '0.76rem', color: '#5A1912' }}>Punch Blocked (Outside Office Premise)</strong>
                  You are currently <strong>{geofence?.distanceMeters ?? 0}m</strong> away from the office. Attendance punch is strictly permitted within the <strong>{geofence?.allowedRadius ?? 100}m</strong> office premise radius.
                </div>
              </div>
            )}

            {/* GPS Error Warning Box with iOS Help & Tap-to-Retry */}
            {!gpsLocked && gpsError && (
              <div style={{
                background: '#F4F0FA',
                border: '1.5px solid #B7A0DC',
                borderRadius: 10,
                padding: '12px 14px',
                margin: '10px 16px 0',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                color: '#3B2867'
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <span style={{ fontSize: '1.3rem', lineHeight: 1 }}><Glyph k="pin" /></span>
                  <div style={{ fontSize: '0.74rem', lineHeight: 1.45, flex: 1 }}>
                    <strong style={{ display: 'block', fontSize: '0.78rem', color: '#2E1F50', marginBottom: 2 }}>
                      Location Permission / GPS Required
                    </strong>
                    {gpsError}
                  </div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6, borderTop: '1px solid #D4C5EB' }}>
                  <span style={{ fontSize: '0.70rem', color: '#4A3282' }}>
                    iPhone: Settings &gt; Safari/Chrome &gt; Location &gt; Turn ON <b>Precise Location</b>
                  </span>
                  <button
                    type="button"
                    onClick={() => fetchGpsLocation(true)}
                    disabled={gpsLoading}
                    style={{
                      border: 'none',
                      background: '#5B3E9E',
                      color: '#FFFFFF',
                      fontSize: '0.75rem',
                      fontWeight: 500,
                      padding: '5px 12px',
                      borderRadius: 6,
                      cursor: gpsLoading ? 'wait' : 'pointer',
                      flexShrink: 0
                    }}
                  >
                    {gpsLoading ? 'Acquiring GPS…' : 'Tap to Retry'}
                  </button>
                </div>
              </div>
            )}

            {/* Confirm Check In/Out button */}
            <div className="swl-checkin-btn-wrap" style={{ margin: '16px', paddingBottom: 28, flexShrink: 0 }}>
              <button
                type="button"
                className="swl-btn-login"
                style={{
                  background: isOutsideGeofence
                    ? '#BC3B2C'
                    : (successMsg ? '#2F7D4B' : (isShiftActive ? '#6E4BAE' : '#23409A')),
                  cursor: (submitting || Boolean(successMsg) || isOutsideGeofence || !gpsLocked)
                    ? (!gpsLocked && gpsError ? 'pointer' : 'not-allowed')
                    : 'pointer',
                  opacity: (submitting || isOutsideGeofence || (!gpsLocked && !gpsError)) ? 0.85 : 1
                }}
                disabled={submitting || Boolean(successMsg) || isOutsideGeofence || (!gpsLocked && !gpsError)}
                onClick={() => {
                  if (!gpsLocked && gpsError) {
                    fetchGpsLocation(true)
                    return
                  }
                  handleConfirmPunch()
                }}
              >
                {isOutsideGeofence
                  ? `Outside Office (${geofence?.distanceMeters ?? 0}m > ${geofence?.allowedRadius ?? 100}m)`
                  : (!gpsLocked
                      ? (gpsLoading
                          ? 'Acquiring GPS Location…'
                          : (gpsError ? 'Tap to Retry Location' : 'Acquiring GPS Location…'))
                      : (successMsg
                          ? successMsg
                          : (submitting
                              ? 'Verifying & Saving…'
                              : (isShiftActive ? 'Confirm Check Out' : 'Confirm Check In'))))}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Nav */}
      <div className="swl-mobile-nav">
        <div className="swl-nav-item" onClick={() => onNavigate('emp_home')}>
          <Icons.Home active={false} />
          <span>Home</span>
        </div>
        <div className="swl-nav-item active" onClick={() => onNavigate('emp_history')}>
          <Icons.Attendance active={true} />
          <span>Attendance</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('emp_leave')}>
          <Icons.Leave active={false} />
          <span>Leave</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('emp_profile')}>
          <Icons.Profile active={false} />
          <span>Profile</span>
        </div>
      </div>
    </div>
  )
}

/* =========================================================================
   4. LIVE ATTENDANCE HISTORY SCREEN (SCREEN 5) - CALENDAR & DAILY RECORDS
   ========================================================================= */
function LiveAttendanceHistoryScreen({ onNavigate, onViewSelfie, officeTiming }) {
  const { user } = useAuth()
  const todayKey = todayDateKey()

  const [historyTab, setHistoryTab] = useState('my') // 'my' | 'team'
  const [currentDate, setCurrentDate] = useState(new Date())
  const [attendanceRecords, setAttendanceRecords] = useState([])
  const [todayRecord, setTodayRecord] = useState(null)

  // Team Attendance State
  const [selectedTeamDate, setSelectedTeamDate] = useState(todayKey)
  const [teamRecords, setTeamRecords] = useState([])
  const [teamUsers, setTeamUsers] = useState([])
  const [teamSearch, setTeamSearch] = useState('')
  const [teamFilter, setTeamFilter] = useState('all') // 'all' | 'working' | 'completed' | 'not-arrived'

  const monthStr = useMemo(() => {
    const y = currentDate.getFullYear()
    const m = String(currentDate.getMonth() + 1).padStart(2, '0')
    return `${y}-${m}`
  }, [currentDate])

  const monthLabel = useMemo(() => {
    return currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  }, [currentDate])

  // Fetch monthly records for current user
  useEffect(() => {
    if (!user?.uid || !isFirebaseConfigured || !db) return

    const q = query(
      collection(db, 'attendance'),
      where('uid', '==', user.uid),
      where('month', '==', monthStr)
    )

    const unsub = onSnapshot(q, (snap) => {
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      docs.sort((a, b) => {
        const dDiff = (a.date || '').localeCompare(b.date || '')
        if (dDiff !== 0) return dDiff
        const aT = a.checkInTime?.seconds || (a.checkInTime ? new Date(a.checkInTime).getTime() : 0)
        const bT = b.checkInTime?.seconds || (b.checkInTime ? new Date(b.checkInTime).getTime() : 0)
        return aT - bT
      })
      setAttendanceRecords(docs)
      const t = docs.find(d => d.date === todayKey)
      setTodayRecord(t || null)
      autoResolveMissingPunchOuts(docs, officeTiming)
    })

    return () => unsub()
  }, [user?.uid, monthStr, todayKey, officeTiming])

  // Fetch Team attendance records & users list for selected date
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return

    const qAtt = query(
      collection(db, 'attendance'),
      where('date', '==', selectedTeamDate)
    )

    const unsubAtt = onSnapshot(qAtt, (snap) => {
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      setTeamRecords(docs)
      autoResolveMissingPunchOuts(docs, officeTiming)
    })

    const unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
      const list = snap.docs
        .map(d => ({ uid: d.id, ...d.data() }))
        .filter(u => !isUserAdmin(u))
      setTeamUsers(list)
    })

    return () => {
      unsubAtt()
      unsubUsers()
    }
  }, [selectedTeamDate])

  // Generate Calendar cells matching month
  const currentMonthKey = useMemo(() => {
    const y = currentDate.getFullYear()
    const m = String(currentDate.getMonth() + 1).padStart(2, '0')
    return `${y}-${m}`
  }, [currentDate])

  const monthHolidays = useMemo(() => {
    return getHolidaysInMonth(currentMonthKey)
  }, [currentMonthKey])

  const calendarDays = useMemo(() => {
    const year = currentDate.getFullYear()
    const month = currentDate.getMonth()

    const firstDayIndex = new Date(year, month, 1).getDay() // 0 = Sun
    const totalDays = new Date(year, month + 1, 0).getDate()

    const cells = []
    for (let i = 0; i < firstDayIndex; i++) {
      cells.push({ num: '', type: 'empty' })
    }

    for (let d = 1; d <= totalDays; d++) {
      const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      const rec = attendanceRecords.find(r => r.date === dateKey)
      const holiday = getHoliday(dateKey)
      const cellDate = new Date(year, month, d)
      const isSunday = cellDate.getDay() === 0

      let type = 'empty'
      if (rec) {
        const lateInfo = getAttendanceLateInfo(rec, officeTiming)
        if (lateInfo.isLate) type = 'l'
        else if (rec.status === 'present' || rec.checkInTime) type = 'p'
        else if (rec.status === 'absent') type = 'a'
        else type = 'p'
      } else if (holiday) {
        type = 'h' // Official Festival/Holiday OFF
      } else if (isSunday) {
        type = 'sun' // Sunday OFF
      } else if (dateKey < PORTAL_START_DATE) {
        type = 'pre' // Pre-Portal Period (Not Absent!)
      } else {
        const isPast = cellDate < new Date()
        // Mon-Sat are working days. Unpunched past working days after portal launch are absent
        if (isPast && dateKey < todayKey) {
          type = 'a'
        }
      }

      cells.push({ num: d, type, dateKey, holiday })
    }

    return cells
  }, [currentDate, attendanceRecords, todayKey, officeTiming])

  const presentCount = attendanceRecords.filter(r => r.status === 'present' || r.checkInTime).length
  const lateCount = attendanceRecords.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
  const absentCount = calendarDays.filter(c => c.type === 'a').length
  const holidayCount = calendarDays.filter(c => c.type === 'h').length

  function changeMonth(delta) {
    const d = new Date(currentDate)
    d.setMonth(d.getMonth() + delta)
    setCurrentDate(d)
  }

  function changeTeamDate(deltaDays) {
    const parts = selectedTeamDate.split('-').map(Number)
    const cur = new Date(parts[0], parts[1] - 1, parts[2])
    cur.setDate(cur.getDate() + deltaDays)
    const y = cur.getFullYear()
    const m = String(cur.getMonth() + 1).padStart(2, '0')
    const d = String(cur.getDate()).padStart(2, '0')
    setSelectedTeamDate(`${y}-${m}-${d}`)
  }

  // Combined Team Directory with attendance details
  const filteredTeamList = useMemo(() => {
    // Merge users directory with attendance records
    const combined = teamUsers.map((u, i) => {
      const att = teamRecords.find(r => r.uid === u.uid || r.email === u.email)
      let calcDuration = '—'
      if (att?.checkInTime) {
        const inD = att.checkInTime.toDate ? att.checkInTime.toDate() : new Date(att.checkInTime)
        const outD = att.checkOutTime
          ? (att.checkOutTime.toDate ? att.checkOutTime.toDate() : new Date(att.checkOutTime))
          : (selectedTeamDate === todayKey ? new Date() : null)
        if (outD) {
          const diffMs = Math.max(0, outD - inD)
          const hrs = Math.floor(diffMs / (1000 * 60 * 60))
          const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))
          calcDuration = `${hrs}h ${mins}m`
        }
      }

      const lateInfo = getAttendanceLateInfo(att, officeTiming)
      return {
        uid: u.uid,
        name: u.name || u.email?.split('@')[0] || 'Team Member',
        email: u.email || '',
        role: u.role || u.designation || 'Staff',
        photoURL: u.photoURL || null,
        avatar: u.photoURL || null,
        attendance: att || null,
        duration: calcDuration,
        hasIn: Boolean(att?.checkInTime),
        hasOut: Boolean(att?.checkOutTime),
        isLate: lateInfo.isLate,
        lateMinutes: lateInfo.lateMinutes,
        lateText: lateInfo.lateText,
        inUrl: att?.checkInSelfieUrl || att?.checkInPhotoUrl || att?.selfieUrl || null,
        outUrl: att?.checkOutSelfieUrl || att?.checkOutPhotoUrl || null,
        loc: att?.checkInLocation || att?.location || null
      }
    })

    return combined.filter(item => {
      if (teamSearch.trim()) {
        const s = teamSearch.toLowerCase()
        const matchName = item.name.toLowerCase().includes(s)
        const matchEmail = item.email.toLowerCase().includes(s)
        if (!matchName && !matchEmail) return false
      }

      if (teamFilter === 'working') return item.hasIn && !item.hasOut
      if (teamFilter === 'completed') return item.hasIn && item.hasOut
      if (teamFilter === 'not-arrived') return !item.hasIn
      return true
    })
  }, [teamUsers, teamRecords, selectedTeamDate, todayKey, teamSearch, teamFilter, officeTiming])

  const todayInSelfie = todayRecord?.checkInSelfieUrl || todayRecord?.checkInPhotoUrl || todayRecord?.selfieUrl
  const todayOutSelfie = todayRecord?.checkOutSelfieUrl || todayRecord?.checkOutPhotoUrl
  const todayLoc = todayRecord?.checkInLocation || todayRecord?.location

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <div className="no-scrollbar" style={{ flex: 1, overflowY: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        <div className="swl-screen-top-nav">
          <button className="swl-nav-back-btn" onClick={() => onNavigate('emp_home')}>
            <Icons.BackArrow />
          </button>
          <span>Attendance Records</span>
          <Icons.Calendar />
        </div>

        {/* Tab Switcher: My Attendance vs Team Records */}
        <div className="swl-tab-pill-row" style={{ margin: '8px 16px 12px 16px' }}>
          <button
            type="button"
            className={`swl-tab-pill ${historyTab === 'my' ? 'active' : ''}`}
            onClick={() => setHistoryTab('my')}
          >
            My Attendance
          </button>
          <button
            type="button"
            className={`swl-tab-pill ${historyTab === 'team' ? 'active' : ''}`}
            onClick={() => setHistoryTab('team')}
          >
            Team Records ({teamRecords.length})
          </button>
        </div>

        {/* SUBTAB 1: MY OWN ATTENDANCE */}
        {historyTab === 'my' && (
          <div>
            {/* Calendar Widget */}
            <div className="swl-calendar-card">
              <div className="swl-month-header">
                <span style={{ cursor: 'pointer' }} onClick={() => changeMonth(-1)}>&lt;</span>
                <span>{monthLabel}</span>
                <span style={{ cursor: 'pointer' }} onClick={() => changeMonth(1)}>&gt;</span>
              </div>

              <div className="swl-cal-weekdays">
                <span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span>
              </div>

              <div className="swl-cal-grid">
                {calendarDays.map((d, i) => (
                  <div
                    key={i}
                    className={`swl-cal-day ${d.type}`}
                    title={d.holiday ? `${d.holiday.name} (Official Holiday Off)` : d.type === 'sun' ? 'Sunday Off' : d.type === 'p' ? 'Present' : d.type === 'a' ? 'Absent' : ''}
                  >
                    {d.num}
                  </div>
                ))}
              </div>

              <div className="swl-cal-legend" style={{ flexWrap: 'wrap', gap: 6 }}>
                <span><i className="swl-cal-key p" /> Present</span>
                <span><i className="swl-cal-key a" /> Absent</span>
                <span><i className="swl-cal-key l" /> Late</span>
                <span><i className="swl-cal-key h" /> Holiday Off</span>
                <span><i className="swl-cal-key sun" /> Sunday Off</span>
                <span><i className="swl-cal-key pre" /> Pre-Portal</span>
              </div>
            </div>

            {/* Official Festivals & Holidays Banner */}
            {monthHolidays.length > 0 && (
              <div style={{ margin: '0 12px 10px 12px', background: '#EEF2FA', border: '1px solid #C3CFEA', borderRadius: 12, padding: '10px 14px' }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 600, color: '#1C347F', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <span><Glyph k="calendar" /></span> Official Company Festivals & Holidays:
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {monthHolidays.map((h, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: '#12214F' }}>
                      <span>{h.icon || ''} <strong>{h.name}</strong></span>
                      <span style={{ fontSize: '0.66rem', fontWeight: 500, background: '#DFE6F4', color: '#1C347F', padding: '2px 8px', borderRadius: 999 }}>
                        {new Date(h.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', weekday: 'short' })} • Holiday Off
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Today's Attendance Box with Both Selfies */}
            <div className="swl-today-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span className="swl-today-box-title" style={{ margin: 0 }}>Today's Attendance</span>
                {todayLoc && <LocationBtn location={todayLoc} />}
              </div>
              
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ flex: 1 }}>
                  <div className="swl-today-row" style={{ margin: '2px 0' }}>
                    <span>Check In: {todayRecord?.checkInTime ? formatTime(todayRecord.checkInTime) : 'Not Yet'}</span>
                    <span className={`swl-badge-pill ${todayRecord?.checkInTime ? 'green' : 'yellow'}`}>
                      {todayRecord?.checkInTime ? 'Present' : 'Pending'}
                    </span>
                  </div>
                  <div className="swl-today-row" style={{ margin: '2px 0' }}>
                    <span>Check Out: {todayRecord?.checkOutTime ? formatTime(todayRecord.checkOutTime) : 'Ongoing'}</span>
                    <span className={`swl-badge-pill ${todayRecord?.checkOutTime ? 'green' : 'yellow'}`}>
                      {todayRecord?.checkOutTime ? 'Completed' : 'Pending'}
                    </span>
                  </div>
                </div>

                {/* Selfies Pair */}
                {(todayInSelfie || todayOutSelfie) && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                    <SelfiePairThumbs
                      inUrl={todayInSelfie}
                      outUrl={todayOutSelfie}
                      onViewSelfie={onViewSelfie}
                      date={todayRecord?.date || todayKey}
                      name="My Attendance"
                      inLoc={todayRecord?.checkInLocation}
                      outLoc={todayRecord?.checkOutLocation}
                      inTime={todayRecord?.checkInTime ? formatTime(todayRecord.checkInTime) : ''}
                      outTime={todayRecord?.checkOutTime ? formatTime(todayRecord.checkOutTime) : ''}
                      size={36}
                    />
                    <span style={{ fontSize: '0.55rem', color: '#6E6658', fontWeight: 500 }}>Selfies</span>
                  </div>
                )}
              </div>
            </div>

            {/* Month Summary 4 columns */}
            <div className="swl-stat-cols-4">
              <div>
                <div className="swl-stat-col-num green">{presentCount}</div>
                <div className="swl-stat-col-label">Present</div>
              </div>
              <div>
                <div className="swl-stat-col-num yellow">{lateCount}</div>
                <div className="swl-stat-col-label">Late</div>
              </div>
              <div>
                <div className="swl-stat-col-num red">{absentCount}</div>
                <div className="swl-stat-col-label">Absent</div>
              </div>
              <div>
                <div className="swl-stat-col-num" style={{ color: '#3D5AAE' }}>{holidayCount}</div>
                <div className="swl-stat-col-label">Holidays</div>
              </div>
            </div>

            {/* Monthly Punch Log List with In & Out Selfies */}
            <div style={{ margin: '14px 16px 6px 16px', fontSize: '0.8rem', fontWeight: 600, color: '#1E1A14' }}>
              My Monthly Punches ({attendanceRecords.length})
            </div>

            <div style={{ margin: '0 16px', display: 'flex', flexDirection: 'column', gap: 6, paddingBottom: 16 }}>
              {attendanceRecords.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '16px', color: '#9B9282', fontSize: '0.74rem' }}>
                  No punch logs recorded for this month.
                </div>
              ) : (
                attendanceRecords.map((r) => {
                  const inUrl = r.checkInSelfieUrl || r.checkInPhotoUrl || r.selfieUrl
                  const outUrl = r.checkOutSelfieUrl || r.checkOutPhotoUrl
                  const loc = r.checkInLocation || r.location
                  return (
                    <div key={r.id} className="swl-punch-feed-card">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <SelfiePairThumbs
                          inUrl={inUrl}
                          outUrl={outUrl}
                          onViewSelfie={onViewSelfie}
                          date={r.date}
                          name="My Record"
                          inLoc={r.checkInLocation}
                          outLoc={r.checkOutLocation}
                          inTime={r.checkInTime ? formatTime(r.checkInTime) : ''}
                          outTime={r.checkOutTime ? formatTime(r.checkOutTime) : ''}
                          size={32}
                        />
                        <div>
                          <div style={{ fontSize: '0.74rem', fontWeight: 500, color: '#1E1A14' }}>{r.date}</div>
                          <div style={{ fontSize: '0.66rem', color: '#6E6658' }}>
                            In: {r.checkInTime ? formatTime(r.checkInTime) : '--'}
                            {r.checkOutTime ? ` • Out: ${formatTime(r.checkOutTime)}` : ''}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                        {(() => {
                          const lateInfo = getAttendanceLateInfo(r, officeTiming)
                          return (
                            <span className={`swl-badge-pill ${lateInfo.isLate ? 'yellow' : 'green'}`}>
                              {lateInfo.isLate
                                ? (r.checkOutTime ? `Done (Late${lateInfo.lateText ? ' +' + lateInfo.lateText : ''})` : `Late${lateInfo.lateText ? ' (+' + lateInfo.lateText + ')' : ''}`)
                                : (r.checkOutTime ? 'Done' : 'Present')}
                            </span>
                          )
                        })()}
                        <LocationBtn location={loc} />
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>
        )}

        {/* SUBTAB 2: TEAM RECORDS */}
        {historyTab === 'team' && (
          <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 10, paddingBottom: 16 }}>
            {/* Team Date Selector */}
            <div style={{ background: '#FFFFFF', border: '1px solid #E6DCC8', borderRadius: 12, padding: '8px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <button
                type="button"
                onClick={() => changeTeamDate(-1)}
                style={{ border: 'none', background: '#F3EDDF', borderRadius: 6, padding: '4px 10px', fontWeight: 600, cursor: 'pointer', color: '#3A342B' }}
              >
                &lt;
              </button>
              <div style={{ textAlign: 'center' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#1E1A14' }}>
                  {selectedTeamDate === todayKey ? `Today (${selectedTeamDate})` : selectedTeamDate}
                </span>
                <div style={{ fontSize: '0.65rem', color: '#2F7D4B', fontWeight: 500 }}>
                  {teamRecords.length} member{teamRecords.length === 1 ? '' : 's'} punched
                </div>
              </div>
              <button
                type="button"
                onClick={() => changeTeamDate(1)}
                style={{ border: 'none', background: '#F3EDDF', borderRadius: 6, padding: '4px 10px', fontWeight: 600, cursor: 'pointer', color: '#3A342B' }}
              >
                &gt;
              </button>
            </div>

            {/* Search Filter */}
            <div className="swl-input-box" style={{ padding: '6px 12px' }}>
              <Icons.Search />
              <input
                type="text"
                value={teamSearch}
                onChange={(e) => setTeamSearch(e.target.value)}
                placeholder="Search colleague by name or email..."
                style={{ fontSize: '0.75rem' }}
              />
            </div>

            {/* Quick Status Filter Pills */}
            <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
              {[
                { id: 'all', label: 'All' },
                { id: 'working', label: 'In Office' },
                { id: 'completed', label: 'Completed' },
                { id: 'not-arrived', label: 'Not Arrived' }
              ].map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTeamFilter(f.id)}
                  style={{
                    border: 'none',
                    padding: '4px 10px',
                    borderRadius: 999,
                    fontSize: '0.68rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                    background: teamFilter === f.id ? '#23409A' : '#F3EDDF',
                    color: teamFilter === f.id ? '#FFFFFF' : '#6E6658'
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Team Members List */}
            {filteredTeamList.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 12px', color: '#9B9282', fontSize: '0.78rem' }}>
                No colleagues matching filter for {selectedTeamDate}.
              </div>
            ) : (
              filteredTeamList.map(member => (
                <div key={member.uid} className="swl-team-member-row">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <UserAvatar
                        name={member.name}
                        photoURL={member.photoURL || member.avatar}
                        size={36}
                      />
                      <div>
                        <h4 style={{ margin: '0 0 2px 0', fontSize: '0.8rem', fontWeight: 600, color: '#1E1A14' }}>
                          {member.name}
                        </h4>
                        <span style={{ fontSize: '0.65rem', color: '#6E6658' }}>
                          {member.role}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {/* Selfies Pair */}
                      {(member.inUrl || member.outUrl) && (
                        <SelfiePairThumbs
                          inUrl={member.inUrl}
                          outUrl={member.outUrl}
                          onViewSelfie={onViewSelfie}
                          date={selectedTeamDate}
                          name={member.name}
                          inLoc={member.loc}
                          outLoc={member.attendance?.checkOutLocation}
                          inTime={member.attendance?.checkInTime ? formatTime(member.attendance.checkInTime) : ''}
                          outTime={member.attendance?.checkOutTime ? formatTime(member.attendance.checkOutTime) : ''}
                          size={30}
                        />
                      )}

                      <span
                        className="swl-badge-pill"
                        style={{
                          background: member.isLate ? '#E9E1F5' : (member.hasOut ? '#EEF2FA' : (member.hasIn ? '#EDF5EF' : '#F3EDDF')),
                          color: member.isLate ? '#5B3E9E' : (member.hasOut ? '#23409A' : (member.hasIn ? '#23683D' : '#9B9282'))
                        }}
                      >
                        {member.isLate
                          ? (member.hasOut ? `Completed (Late${member.lateText ? ' +' + member.lateText : ''})` : `Late${member.lateText ? ' (+' + member.lateText + ')' : ''}`)
                          : (member.hasOut ? 'Completed' : (member.hasIn ? 'Present' : 'Absent'))}
                      </span>
                    </div>
                  </div>

                  {/* Punch times & duration breakdown */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#FAF6EC', padding: '6px 10px', borderRadius: 8, fontSize: '0.68rem', color: '#544D41' }}>
                    <div>
                      <span>In: </span>
                      <strong>{member.attendance?.checkInTime ? formatTime(member.attendance.checkInTime) : '--'}</strong>
                      <span style={{ margin: '0 6px', color: '#D3C6AC' }}>|</span>
                      <span>Out: </span>
                      <strong>{member.attendance?.checkOutTime ? formatTime(member.attendance.checkOutTime) : '--'}</strong>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span>Shift: <strong>{member.duration}</strong></span>
                      {member.loc && <LocationBtn location={member.loc} label="🗺️" />}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Bottom Nav */}
      <div className="swl-mobile-nav">
        <div className="swl-nav-item" onClick={() => onNavigate('emp_home')}>
          <Icons.Home active={false} />
          <span>Home</span>
        </div>
        <div className="swl-nav-item active" onClick={() => onNavigate('emp_history')}>
          <Icons.Attendance active={true} />
          <span>Attendance</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('emp_leave')}>
          <Icons.Leave active={false} />
          <span>Leave</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('emp_profile')}>
          <Icons.Profile active={false} />
          <span>Profile</span>
        </div>
      </div>
    </div>
  )
}

export function formatLeaveTargetDates(startDate, endDate) {
  if (!startDate) return '—'
  const parse = (dStr) => {
    if (!dStr) return ''
    try {
      const parts = dStr.split('-')
      if (parts.length === 3) {
        const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
        if (!isNaN(d.getTime())) {
          return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
        }
      }
      const d = new Date(dStr)
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      }
    } catch {}
    return dStr
  }

  const sFormatted = parse(startDate)
  const eFormatted = endDate ? parse(endDate) : sFormatted

  if (!endDate || startDate === endDate) {
    return `${sFormatted} (1 Day)`
  }

  try {
    const d1 = new Date(startDate)
    const d2 = new Date(endDate)
    const diff = Math.max(1, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1)
    return `${sFormatted} – ${eFormatted} (${diff} Days)`
  } catch {
    return `${sFormatted} – ${eFormatted}`
  }
}

export function formatLeaveRequestDateTime(timestamp) {
  if (!timestamp) return 'Just now'
  try {
    let date = null
    if (timestamp.toDate && typeof timestamp.toDate === 'function') {
      date = timestamp.toDate()
    } else if (timestamp instanceof Date) {
      date = timestamp
    } else if (typeof timestamp === 'number' || typeof timestamp === 'string') {
      date = new Date(timestamp)
    }
    if (!date || isNaN(date.getTime())) return 'Recently'
    const datePart = date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    })
    const timePart = date.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    })
    return `${datePart} at ${timePart}`
  } catch {
    return 'Recently'
  }
}

/* =========================================================================
   5. LIVE LEAVE APPLICATION SCREEN (SCREEN 6) - LEAVE APPLY & MEDICAL PROOF
   ========================================================================= */
function LiveLeaveAppScreen({ onNavigate }) {
  const { user, profile } = useAuth()
  const today = todayDateKey()

  const [tab, setTab] = useState('apply') // 'apply' | 'requests'
  const [leaveType, setLeaveType] = useState('Casual Leave')
  const [startDate, setStartDate] = useState(today)
  const [endDate, setEndDate] = useState(today)
  const [reason, setReason] = useState('')
  const [proofPhotoUrl, setProofPhotoUrl] = useState(null)
  const [proofPhotoName, setProofPhotoName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submittedSuccess, setSubmittedSuccess] = useState(false)

  const [myLeaves, setMyLeaves] = useState([])

  // Subscribe to employee's leaves
  useEffect(() => {
    if (!user?.uid) return
    const unsub = subscribeLeaves({
      uid: user.uid,
      onUpdate: (list) => setMyLeaves(list),
      onError: (err) => console.warn('Leaves stream note:', err)
    })
    return () => unsub && unsub()
  }, [user?.uid])

  function handleProofFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setProofPhotoName(file.name)
    const reader = new FileReader()
    reader.onload = (evt) => {
      setProofPhotoUrl(evt.target.result)
    }
    reader.readAsDataURL(file)
  }

  async function handleApplyLeave(e) {
    e.preventDefault()
    if (profile?.status === 'disabled' || profile?.disabled) {
      alert('Your employee account has been deactivated by the administrator. Leave applications cannot be submitted.')
      return
    }
    if (!reason.trim()) {
      alert('Please enter a brief reason for your leave request.')
      return
    }

    setSubmitting(true)
    try {
      await submitLeaveRequest({
        uid: user.uid,
        userName: profile?.name || user.displayName || user.email?.split('@')[0],
        userEmail: user.email,
        leaveType: leaveType.toLowerCase().replace(' leave', ''),
        startDate,
        endDate,
        daysCount: 1,
        reason,
        proofPhotoUrl
      })
      setSubmittedSuccess(true)
      setTimeout(() => {
        setSubmittedSuccess(false)
        setTab('requests')
        setReason('')
        setProofPhotoUrl(null)
      }, 1000)
    } catch (err) {
      console.error('Submit leave error:', err)
      alert('Failed to submit leave request: ' + err.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCancel(leaveId) {
    if (!confirm('Are you sure you want to cancel this pending leave?')) return
    try {
      await cancelLeaveRequest({ leaveId, uid: user.uid })
    } catch (err) {
      alert('Could not cancel leave: ' + err.message)
    }
  }

  async function handleDeleteLeave(leaveId) {
    if (!window.confirm('Delete this leave record permanently from your history?')) return
    try {
      setMyLeaves((prev) => prev.filter((l) => l.id !== leaveId))
      await deleteLeaveRequest({ leaveId, uid: user.uid })
    } catch (err) {
      console.error('Delete leave error:', err)
      alert('Could not delete leave record: ' + (err.message || 'Error'))
    }
  }

  async function handleClearAllLeaves() {
    if (myLeaves.length === 0) return
    if (!window.confirm(`Are you sure you want to clear all ${myLeaves.length} leave records from your history? This action cannot be undone.`)) {
      return
    }
    const idsToClear = myLeaves.map((l) => l.id)
    try {
      setMyLeaves([])
      await clearLeaveRecords({ uid: user.uid, leaveIds: idsToClear })
    } catch (err) {
      console.error('Clear leaves error:', err)
      alert('Could not clear leave history: ' + (err.message || 'Error'))
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <div className="no-scrollbar" style={{ flex: 1, overflowY: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        <div className="swl-screen-top-nav">
          <button className="swl-nav-back-btn" onClick={() => onNavigate('emp_home')}>
            <Icons.BackArrow />
          </button>
          <span>Apply Leave</span>
          <Icons.Leave active={false} />
        </div>

        <div className="swl-tab-pill-row">
          <button
            className={`swl-tab-pill ${tab === 'apply' ? 'active' : ''}`}
            onClick={() => setTab('apply')}
          >
            Apply Leave
          </button>
          <button
            className={`swl-tab-pill ${tab === 'requests' ? 'active' : ''}`}
            onClick={() => setTab('requests')}
          >
            My Requests ({myLeaves.length})
          </button>
        </div>

        {tab === 'apply' ? (
          <>
            <form onSubmit={handleApplyLeave} className="swl-leave-form">
              <div>
                <label className="swl-form-label">Leave Type</label>
                <div className="swl-input-box">
                  <select
                    value={leaveType}
                    onChange={(e) => setLeaveType(e.target.value)}
                    style={{ width: '100%', border: 'none', background: 'transparent', outline: 'none', fontSize: '0.8rem', color: '#29241D' }}
                  >
                    <option>Casual Leave</option>
                    <option>Sick Leave</option>
                    <option>Earned Leave</option>
                    <option>Emergency Leave</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="swl-form-label">From Date</label>
                <div className="swl-input-box">
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    style={{ width: '100%', border: 'none', background: 'transparent', outline: 'none', fontSize: '0.8rem' }}
                  />
                  <Icons.Calendar />
                </div>
              </div>

              <div>
                <label className="swl-form-label">To Date</label>
                <div className="swl-input-box">
                  <input
                    type="date"
                    value={endDate}
                    min={startDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    style={{ width: '100%', border: 'none', background: 'transparent', outline: 'none', fontSize: '0.8rem' }}
                  />
                  <Icons.Calendar />
                </div>
              </div>

              <div>
                <label className="swl-form-label">Reason</label>
                <textarea
                  required
                  rows="2"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  style={{
                    width: '100%',
                    background: '#FAF6EC',
                    border: '1px solid #E6DCC8',
                    borderRadius: 12,
                    padding: '8px 12px',
                    fontSize: '0.78rem',
                    outline: 'none',
                    minHeight: 50,
                    resize: 'none'
                  }}
                  placeholder="Enter reason for leave..."
                />
              </div>

              {/* Medical proof upload box when Sick Leave is selected */}
              {leaveType === 'Sick Leave' && (
                <div>
                  <label className="swl-form-label">Doctor Slip / Medical Proof</label>
                  <div style={{
                    border: '1.5px dashed #6E4BAE',
                    borderRadius: '12px',
                    padding: '10px',
                    textAlign: 'center',
                    background: '#F4F0FA'
                  }}>
                    {proofPhotoUrl ? (
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.72rem' }}>
                        <span style={{ color: '#1C5532', fontWeight: 500 }}>✓ {proofPhotoName || 'Document Attached'}</span>
                        <button
                          type="button"
                          onClick={() => { setProofPhotoUrl(null); setProofPhotoName(''); }}
                          style={{ border: 'none', background: 'transparent', color: '#BC3B2C', cursor: 'pointer', fontWeight: 600 }}
                        >
                          ✕ Remove
                        </button>
                      </div>
                    ) : (
                      <label style={{ cursor: 'pointer', display: 'block', fontSize: '0.72rem', color: '#4A3282' }}>
                        <span>Click to upload doctor certificate / slip (Photo or PDF)</span>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          style={{ display: 'none' }}
                          onChange={handleProofFile}
                        />
                      </label>
                    )}
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="swl-btn-login"
                style={{ marginTop: 4, background: submittedSuccess ? '#2F7D4B' : '#23409A' }}
                disabled={submitting}
              >
                {submittedSuccess ? '✓ Request Submitted' : (submitting ? 'Submitting…' : 'Submit Request')}
              </button>
            </form>

            {/* Leave Balance Box */}
            <div className="swl-leave-balances">
              <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#1E1A14' }}>Leave Balance</div>
              <div className="swl-balances-grid">
                <div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 600, color: '#23409A' }}>5</div>
                  <div style={{ fontSize: '0.62rem', color: '#6E6658' }}>Sick Leave</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 600, color: '#2F7D4B' }}>7</div>
                  <div style={{ fontSize: '0.62rem', color: '#6E6658' }}>Casual Leave</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 600, color: '#6E4BAE' }}>10</div>
                  <div style={{ fontSize: '0.62rem', color: '#6E6658' }}>Earned Leave</div>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* My Requests Tab */
          <div style={{ padding: '8px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {/* Header with Clear Records Button */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 2px' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#1E1A14' }}>
                Leave Requests ({myLeaves.length})
              </span>
              {myLeaves.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAllLeaves}
                  style={{
                    background: '#FBEEEC',
                    color: '#A82F22',
                    border: '1px solid #ECB9B1',
                    borderRadius: 6,
                    padding: '4px 8px',
                    fontSize: '0.68rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4
                  }}
                  title="Clear all past leave records"
                >
                  <span>Clear History</span>
                </button>
              )}
            </div>

            {myLeaves.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '36px 10px', color: '#9B9282', fontSize: '0.8rem' }}>
                No leave requests submitted yet.
              </div>
            ) : (
              myLeaves.map((l) => (
                <div key={l.id} className="swl-approval-card" style={{ padding: 12, borderRadius: 12 }}>
                  <div className="swl-approval-top" style={{ marginBottom: 6 }}>
                    <div>
                      <p style={{ margin: '0 0 2px 0', fontSize: '0.84rem', fontWeight: 600, color: '#1E1A14' }}>
                        {l.leaveType ? (l.leaveType.charAt(0).toUpperCase() + l.leaveType.slice(1) + ' Leave') : 'Leave'}
                      </p>
                    </div>
                    <span className={`swl-badge-pill ${l.status === 'approved' ? 'green' : (l.status === 'rejected' ? 'red' : 'yellow')}`}>
                      {l.status}
                    </span>
                  </div>

                  {/* Target Leave Dates */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#FAF6EC', padding: '6px 10px', borderRadius: 8, border: '1px solid #E6DCC8', margin: '4px 0' }}>
                    <span style={{ fontSize: '0.82rem' }}><Glyph k="calendar" /></span>
                    <div>
                      <span style={{ fontSize: '0.64rem', color: '#6E6658', display: 'block' }}>Leave Dates:</span>
                      <span style={{ fontSize: '0.74rem', fontWeight: 500, color: '#1E1A14' }}>
                        {formatLeaveTargetDates(l.startDate, l.endDate)}
                      </span>
                    </div>
                  </div>

                  {/* Request Applied Date & Time */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, margin: '4px 0 6px 2px' }}>
                    <span style={{ fontSize: '0.66rem', color: '#6E6658' }}>Applied on:</span>
                    <span style={{ fontSize: '0.68rem', fontWeight: 600, color: '#3A342B' }}>
                      {formatLeaveRequestDateTime(l.createdAt)}
                    </span>
                  </div>

                  {/* Reason */}
                  {l.reason && (
                    <div style={{ fontSize: '0.72rem', color: '#544D41', fontStyle: 'italic', margin: '4px 0 8px 2px' }}>
                      "{l.reason}"
                    </div>
                  )}

                  {/* Rejection Reason display if rejected by Admin */}
                  {l.status === 'rejected' && (l.rejectionReason || l.adminNote) && (
                    <div style={{
                      background: '#FBEEEC',
                      border: '1px solid #DF8E82',
                      borderRadius: 8,
                      padding: '8px 10px',
                      margin: '6px 0',
                      fontSize: '0.72rem',
                      color: '#711F16'
                    }}>
                      <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4, marginBottom: 2 }}>
                        <span>Rejection Reason from Admin:</span>
                      </div>
                      <div style={{ color: '#5A1912' }}>
                        {l.rejectionReason || l.adminNote}
                      </div>
                    </div>
                  )}

                  {/* Doctor Proof Slip if attached */}
                  {l.proofPhotoUrl && (
                    <div style={{ margin: '6px 0' }}>
                      <a
                        href={l.proofPhotoUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: '0.68rem',
                          color: '#23683D',
                          background: '#EDF5EF',
                          border: '1px solid #BAD7C2',
                          padding: '3px 8px',
                          borderRadius: 6,
                          textDecoration: 'none',
                          fontWeight: 500
                        }}
                      >
                        View Attached Proof
                      </a>
                    </div>
                  )}

                  {/* Bottom Action Row (Cancel pending / Delete record) */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginTop: 8, paddingTop: 6, borderTop: '1px solid #F3EDDF' }}>
                    {l.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => handleCancel(l.id)}
                        style={{
                          border: '1px solid #D3C6AC',
                          background: '#FFFFFF',
                          color: '#6E6658',
                          padding: '3px 9px',
                          borderRadius: 6,
                          fontSize: '0.68rem',
                          fontWeight: 500,
                          cursor: 'pointer'
                        }}
                      >
                        Cancel Request
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDeleteLeave(l.id)}
                      style={{
                        border: '1px solid #ECB9B1',
                        background: '#FBEEEC',
                        color: '#A82F22',
                        padding: '3px 9px',
                        borderRadius: 6,
                        fontSize: '0.68rem',
                        fontWeight: 500,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3
                      }}
                      title="Permanently delete this record"
                    >
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Bottom Nav */}
      <div className="swl-mobile-nav">
        <div className="swl-nav-item" onClick={() => onNavigate('emp_home')}>
          <Icons.Home active={false} />
          <span>Home</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('emp_history')}>
          <Icons.Attendance active={false} />
          <span>Attendance</span>
        </div>
        <div className="swl-nav-item active" onClick={() => onNavigate('emp_leave')}>
          <Icons.Leave active={true} />
          <span>Leave</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('emp_profile')}>
          <Icons.Profile active={false} />
          <span>Profile</span>
        </div>
      </div>
    </div>
  )
}

/* =========================================================================
   6. LIVE PROFILE SCREEN (SCREEN 7)
   ========================================================================= */
function LiveProfileScreen({ onNavigate, onLogout, onViewSelfie, officeConfig, officeTiming }) {
  const { user, profile, currentDevice } = useAuth()
  const todayKey = todayDateKey()

  const [subview, setSubview] = useState('menu') // 'menu' | 'personal_info' | 'contact_admin' | 'change_password' | 'settings'
  const [todayRecord, setTodayRecord] = useState(null)

  // Handle back navigation for profile subviews so app never closes
  useEffect(() => {
    if (subview === 'menu') return
    try {
      window.history.pushState({ app: 'swl', profileSubview: subview }, '')
    } catch (_) {}

    const onPop = () => {
      setSubview('menu')
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [subview])

  // Personal Info Form State
  const [editName, setEditName] = useState(profile?.name || user?.displayName || 'Rahul Sharma')
  const [editPhone, setEditPhone] = useState(profile?.phone || '+91 98765 43210')
  const [editDept, setEditDept] = useState(profile?.department || profile?.role || 'Software Engineering')
  const [infoSaving, setInfoSaving] = useState(false)
  const [infoMsg, setInfoMsg] = useState('')
  const [photoUploading, setPhotoUploading] = useState(false)
  const [photoMsg, setPhotoMsg] = useState('')

  // Change Password State
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrentPwd, setShowCurrentPwd] = useState(false)
  const [showNewPwd, setShowNewPwd] = useState(false)
  const [showConfirmPwd, setShowConfirmPwd] = useState(false)
  const [pwdSaving, setPwdSaving] = useState(false)
  const [pwdMsg, setPwdMsg] = useState('')
  const [resetSending, setResetSending] = useState(false)

  // Contact Admin Query State
  const [querySubject, setQuerySubject] = useState('')
  const [queryMessage, setQueryMessage] = useState('')
  const [querySending, setQuerySending] = useState(false)
  const [queryMsg, setQueryMsg] = useState('')

  // Official Admin contact email
  const ADMIN_OFFICIAL_EMAIL = 'admin@softwindlabs.com'

  // Fetch today's record to display employee's selfie if available
  useEffect(() => {
    if (!user?.uid || !isFirebaseConfigured || !db) return
    const q = query(
      collection(db, 'attendance'),
      where('uid', '==', user.uid),
      where('date', '==', todayKey)
    )
    const unsub = onSnapshot(q, (snap) => {
      if (!snap.empty) {
        setTodayRecord({ id: snap.docs[0].id, ...snap.docs[0].data() })
      }
    })
    return () => unsub()
  }, [user?.uid, todayKey])

  const name = profile?.name || user?.displayName || user?.email?.split('@')[0] || 'Rahul Sharma'
  const role = profile?.role || profile?.designation || 'Software Developer'
  const empId = profile?.employeeId || profile?.empId || 'SWL-1048'
  const joinDate = profile?.joiningDate || '15 Jan 2024'

  const activeSelfie = todayRecord?.checkInSelfieUrl || todayRecord?.checkInPhotoUrl || todayRecord?.selfieUrl
  const profilePhoto = profile?.photoURL || user?.photoURL || null

  async function handlePhotoSelected(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setPhotoUploading(true)
    setPhotoMsg('')
    try {
      const base64Url = await processImageFile(file, 350, 350, 0.82)
      if (isFirebaseConfigured && db && user?.uid) {
        await setDoc(doc(db, 'users', user.uid), {
          photoURL: base64Url,
          updatedAt: serverTimestamp()
        }, { merge: true })
        if (user && updateProfile) {
          await updateProfile(user, { photoURL: base64Url }).catch(() => {})
        }
      }
      setPhotoMsg('✓ Profile photo updated successfully!')
      setTimeout(() => setPhotoMsg(''), 3000)
    } catch (err) {
      alert('Photo update failed: ' + (err.message || 'Please retry.'))
    } finally {
      setPhotoUploading(false)
      if (e.target) e.target.value = ''
    }
  }

  async function handleSavePersonalInfo(e) {
    e.preventDefault()
    setInfoSaving(true)
    setInfoMsg('')
    try {
      if (isFirebaseConfigured && db && user?.uid) {
        await setDoc(doc(db, 'users', user.uid), {
          name: editName.trim(),
          phone: editPhone.trim(),
          department: editDept.trim(),
          role: editDept.trim(),
          updatedAt: serverTimestamp()
        }, { merge: true })
      }
      if (user && updateProfile) {
        await updateProfile(user, { displayName: editName.trim() }).catch(() => {})
      }
      setInfoMsg('✓ Personal information updated successfully!')
      setTimeout(() => {
        setInfoMsg('')
        setSubview('menu')
      }, 1200)
    } catch (err) {
      setInfoMsg(err.message || 'Error updating profile.')
    } finally {
      setInfoSaving(false)
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault()
    setPwdMsg('')
    if (!currentPassword) {
      setPwdMsg('Please enter your current password.')
      return
    }
    if (!newPassword || newPassword.length < 6) {
      setPwdMsg('New password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPwdMsg('New passwords do not match.')
      return
    }
    setPwdSaving(true)
    try {
      if (user && user.email) {
        // Re-authenticate user to avoid auth/requires-recent-login error
        const credential = EmailAuthProvider.credential(user.email, currentPassword)
        await reauthenticateWithCredential(user, credential)
        await updatePassword(user, newPassword)
        setPwdMsg('✓ Password updated successfully!')
        setTimeout(() => {
          setPwdMsg('')
          setCurrentPassword('')
          setNewPassword('')
          setConfirmPassword('')
          setSubview('menu')
        }, 1400)
      } else {
        throw new Error('User session not found. Please log in again.')
      }
    } catch (err) {
      console.error('Password change error:', err)
      let msg = err.message || 'Failed to update password.'
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        msg = 'Current password is incorrect. Please check or use the reset link below.'
      } else if (err.code === 'auth/requires-recent-login') {
        msg = 'Session expired. Please log out and sign back in to change password.'
      } else if (err.code === 'auth/weak-password') {
        msg = 'Password is too weak. Please use at least 6 characters.'
      }
      setPwdMsg(msg)
    } finally {
      setPwdSaving(false)
    }
  }

  async function handleSendResetEmail() {
    if (!user?.email) return
    setResetSending(true)
    setPwdMsg('')
    try {
      await sendPasswordResetEmail(auth, user.email)
      setPwdMsg(`✓ Password reset email sent to ${user.email}. Check your inbox!`)
    } catch (err) {
      setPwdMsg(err.message || 'Failed to send reset link.')
    } finally {
      setResetSending(false)
    }
  }

  async function handleSendAdminQuery(e) {
    e.preventDefault()
    if (!querySubject.trim() || !queryMessage.trim()) {
      setQueryMsg('Please fill in both subject and message.')
      return
    }
    setQuerySending(true)
    setQueryMsg('')
    try {
      if (isFirebaseConfigured && db) {
        await addDoc(collection(db, 'admin_queries'), {
          uid: user?.uid || 'anon',
          senderName: name,
          senderEmail: user?.email || '',
          subject: querySubject.trim(),
          message: queryMessage.trim(),
          status: 'pending',
          createdAt: serverTimestamp()
        })
      }
      setQueryMsg('✓ Message submitted! Administrator will reply shortly.')
      setTimeout(() => {
        setQueryMsg('')
        setQuerySubject('')
        setQueryMessage('')
        setSubview('menu')
      }, 1500)
    } catch (err) {
      setQueryMsg(err.message || 'Error sending query. Please send direct email.')
    } finally {
      setQuerySending(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <div className="no-scrollbar" style={{ flex: 1, overflowY: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        {/* SUBVIEW 1: MENU ROOT */}
        {subview === 'menu' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '12px 0 18px 0' }}>
            {/* HERO PROFILE CARD */}
            <div className="swl-profile-hero" style={{ position: 'relative', margin: '0 16px', borderRadius: 12, padding: '18px 16px' }}>
              <div style={{ position: 'relative', display: 'inline-block' }}>
                <UserAvatar
                  name={name}
                  photoURL={profilePhoto}
                  size={78}
                  fontSize="2rem"
                  border="1px solid #D3C6AC"
                  title={profilePhoto ? "Click to view full photo" : `${name}'s Profile Initial`}
                  onClick={() => {
                    if (profilePhoto && onViewSelfie) {
                      onViewSelfie({
                        photoUrl: profilePhoto,
                        name: `${name}'s Profile Photo`,
                        date: todayRecord?.date || todayKey,
                        time: todayRecord?.checkInTime ? formatTime(todayRecord.checkInTime) : 'Profile Avatar'
                      })
                    }
                  }}
                />
                <label
                  htmlFor="emp-photo-input"
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    right: 0,
                    background: '#1E1A14',
                    color: '#FFFFFF',
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: photoUploading ? 'wait' : 'pointer',
                    boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)',
                    border: '2px solid #FFFFFF',
                    fontSize: '0.8rem'
                  }}
                  title="Upload / Change Profile Photo"
                >
                  {photoUploading ? <Glyph k="clock" /> : <Glyph k="camera" />}
                  <input
                    id="emp-photo-input"
                    type="file"
                    accept="image/*"
                    disabled={photoUploading}
                    style={{ display: 'none' }}
                    onChange={handlePhotoSelected}
                  />
                </label>
              </div>

              <div style={{ marginTop: 6 }}>
                <label
                  htmlFor="emp-photo-input"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '3px 10px',
                    background: '#F3EDDF',
                    border: '1px solid #D3C6AC',
                    borderRadius: 6,
                    fontSize: '0.66rem',
                    fontWeight: 500,
                    color: '#3A342B',
                    cursor: 'pointer'
                  }}
                >
                  <Glyph k="camera" /> {photoUploading ? 'Saving Photo...' : 'Change Profile Photo'}
                </label>
              </div>

              {photoMsg && (
                <div style={{ fontSize: '0.68rem', color: '#23683D', fontWeight: 500, marginTop: 4 }}>
                  {photoMsg}
                </div>
              )}

              <h3 style={{ margin: '8px 0 2px 0', fontSize: '1.1rem', fontWeight: 600, color: '#1E1A14' }}>
                {name}
              </h3>
              <p style={{ margin: 0, fontSize: '0.74rem', color: '#6E6658' }}>
                {role} • <span style={{ color: '#23409A', fontWeight: 500 }}>{empId}</span>
              </p>
              <div style={{ display: 'flex', gap: 6, justifyContent: 'center', marginTop: 8, flexWrap: 'wrap' }}>
                <span className="swl-badge-pill green">Active Member</span>
                <span className="swl-badge-pill" style={{ background: '#EEF2FA', color: '#23409A' }}>
                  {user?.email}
                </span>
              </div>
            </div>

            {/* QUICK STATS STRIP */}
            {(() => {
              const todayLate = getAttendanceLateInfo(todayRecord, officeTiming)
              return (
                <div style={{ margin: '0 16px', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  <div style={{ background: '#FFFFFF', border: '1px solid #E6DCC8', borderRadius: 12, padding: '10px 8px', textAlign: 'center', boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)' }}>
                    <div style={{ fontSize: '0.62rem', fontWeight: 500, color: '#6E6658', textTransform: 'uppercase' }}>Today Shift</div>
                    <div style={{ fontSize: '0.76rem', fontWeight: 600, color: todayLate.isLate ? '#5B3E9E' : (todayRecord?.checkInTime ? '#2F7D4B' : '#6E4BAE'), marginTop: 3 }}>
                      {todayLate.isLate
                        ? (todayRecord?.checkOutTime ? 'Completed (Late)' : `Late (+${todayLate.lateText})`)
                        : (todayRecord?.checkOutTime ? 'Completed' : (todayRecord?.checkInTime ? `In ${formatTime(todayRecord.checkInTime)}` : 'Pending'))}
                    </div>
                  </div>
                  <div style={{ background: '#FFFFFF', border: '1px solid #E6DCC8', borderRadius: 12, padding: '10px 8px', textAlign: 'center', boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)' }}>
                    <div style={{ fontSize: '0.62rem', fontWeight: 500, color: '#6E6658', textTransform: 'uppercase' }}>GPS Radius</div>
                    <div style={{ fontSize: '0.76rem', fontWeight: 600, color: '#23409A', marginTop: 3 }}>
                      {officeConfig?.radiusMeters || 100}m Strict
                    </div>
                  </div>
                  <div style={{ background: '#FFFFFF', border: '1px solid #E6DCC8', borderRadius: 12, padding: '10px 8px', textAlign: 'center', boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)' }}>
                    <div style={{ fontSize: '0.62rem', fontWeight: 500, color: '#6E6658', textTransform: 'uppercase' }}>Account Status</div>
                    <div style={{ fontSize: '0.76rem', fontWeight: 600, color: '#2F7D4B', marginTop: 3 }}>
                      Active ✓
                    </div>
                  </div>
                </div>
              )
            })()}

            {/* SECTION 1: ACCOUNT & SETTINGS */}
            <div style={{ margin: '0 16px' }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 600, color: '#9B9282', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6, paddingLeft: 4 }}>
                Account &amp; Security
              </div>
              <div style={{ background: '#FFFFFF', border: '1px solid #E6DCC8', borderRadius: 12, overflow: 'hidden' }}>
                <div className="swl-menu-item" onClick={() => setSubview('personal_info')} style={{ cursor: 'pointer', padding: '12px 14px', borderBottom: '1px solid #F3EDDF' }}>
                  <div className="swl-menu-left">
                    <Icons.User />
                    <div>
                      <span style={{ fontWeight: 500, fontSize: '0.82rem', color: '#1E1A14' }}>Personal Information</span>
                      <span style={{ display: 'block', fontSize: '0.64rem', color: '#6E6658' }}>Name, phone &amp; department profile</span>
                    </div>
                  </div>
                  <Icons.RightChevron />
                </div>

                <div className="swl-menu-item" onClick={() => setSubview('change_password')} style={{ cursor: 'pointer', padding: '12px 14px' }}>
                  <div className="swl-menu-left">
                    <Icons.Lock />
                    <div>
                      <span style={{ fontWeight: 500, fontSize: '0.82rem', color: '#1E1A14' }}>Change Password</span>
                      <span style={{ display: 'block', fontSize: '0.64rem', color: '#6E6658' }}>Update employee login password</span>
                    </div>
                  </div>
                  <Icons.RightChevron />
                </div>
              </div>
            </div>

            {/* SECTION 2: ATTENDANCE & WORKSPACE */}
            <div style={{ margin: '0 16px' }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 600, color: '#9B9282', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6, paddingLeft: 4 }}>
                Work &amp; Attendance
              </div>
              <div style={{ background: '#FFFFFF', border: '1px solid #E6DCC8', borderRadius: 12, overflow: 'hidden' }}>
                <div className="swl-menu-item" onClick={() => onNavigate('emp_history')} style={{ cursor: 'pointer', padding: '12px 14px', borderBottom: '1px solid #F3EDDF' }}>
                  <div className="swl-menu-left">
                    <Icons.Attendance active={false} />
                    <div>
                      <span style={{ fontWeight: 500, fontSize: '0.82rem', color: '#1E1A14' }}>Attendance History</span>
                      <span style={{ display: 'block', fontSize: '0.64rem', color: '#6E6658' }}>Punch timestamps &amp; calendar view</span>
                    </div>
                  </div>
                  <Icons.RightChevron />
                </div>

                <div className="swl-menu-item" onClick={() => onNavigate('emp_leave')} style={{ cursor: 'pointer', padding: '12px 14px', borderBottom: '1px solid #F3EDDF' }}>
                  <div className="swl-menu-left">
                    <Icons.Leave active={false} />
                    <div>
                      <span style={{ fontWeight: 500, fontSize: '0.82rem', color: '#1E1A14' }}>Leave Requests</span>
                      <span style={{ display: 'block', fontSize: '0.64rem', color: '#6E6658' }}>Apply leave &amp; check approvals</span>
                    </div>
                  </div>
                  <Icons.RightChevron />
                </div>

                <div className="swl-menu-item" onClick={() => setSubview('settings')} style={{ cursor: 'pointer', padding: '12px 14px' }}>
                  <div className="swl-menu-left">
                    <Icons.Settings />
                    <div>
                      <span style={{ fontWeight: 500, fontSize: '0.82rem', color: '#1E1A14' }}>Office Geofence Info</span>
                      <span style={{ display: 'block', fontSize: '0.64rem', color: '#6E6658' }}>Verified premise ({officeConfig?.radiusMeters || 100}m radius)</span>
                    </div>
                  </div>
                  <Icons.RightChevron />
                </div>
              </div>
            </div>

            {/* SECTION 3: SUPPORT & EXIT */}
            <div style={{ margin: '0 16px' }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 600, color: '#9B9282', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6, paddingLeft: 4 }}>
                Support &amp; Session
              </div>
              <div style={{ background: '#FFFFFF', border: '1px solid #E6DCC8', borderRadius: 12, overflow: 'hidden' }}>
                <div className="swl-menu-item" onClick={() => setSubview('contact_admin')} style={{ cursor: 'pointer', padding: '12px 14px', borderBottom: '1px solid #F3EDDF' }}>
                  <div className="swl-menu-left">
                    <Icons.Mail />
                    <div>
                      <span style={{ fontWeight: 500, fontSize: '0.82rem', color: '#1E1A14' }}>Contact Admin Desk</span>
                      <span style={{ display: 'block', fontSize: '0.64rem', color: '#23409A', fontWeight: 600 }}>admin@softwindlabs.com</span>
                    </div>
                  </div>
                  <Icons.RightChevron />
                </div>

                <div className="swl-menu-item logout" onClick={onLogout} style={{ cursor: 'pointer', padding: '12px 14px' }}>
                  <div className="swl-menu-left">
                    <Icons.Logout />
                    <div>
                      <span style={{ fontWeight: 500, fontSize: '0.82rem', color: '#BC3B2C' }}>Sign Out</span>
                      <span style={{ display: 'block', fontSize: '0.64rem', color: '#9B9282' }}>End session on this device</span>
                    </div>
                  </div>
                  <Icons.RightChevron />
                </div>
              </div>
            </div>

            {/* WORKSPACE IDENTITY & SYSTEM CARD AT THE BOTTOM */}
            <div style={{ margin: '4px 16px 8px 16px', background: '#FAF6EC', border: '1px dashed #D3C6AC', borderRadius: 12, padding: '12px 14px', textAlign: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <span style={{ fontSize: '0.82rem' }}><Glyph k="shield" /></span>
                <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#3A342B' }}>Softwind Labs Enterprise Portal</span>
              </div>
              <p style={{ margin: '4px 0 8px 0', fontSize: '0.64rem', color: '#6E6658', lineHeight: 1.4 }}>
                Protected with strict GPS geofencing &amp; facial selfie verification • v2.4
              </p>
              <AppUpdateSyncButton />
            </div>
          </div>
        )}

        {/* SUBVIEW 2: PERSONAL INFORMATION */}
        {subview === 'personal_info' && (
          <div>
            <div className="swl-subview-header">
              <button
                type="button"
                className="swl-nav-back-btn"
                onClick={() => setSubview('menu')}
              >
                <Icons.BackArrow />
              </button>
              <h4 className="swl-subview-title">Personal Information</h4>
              <div style={{ width: 18 }} />
            </div>

            <form onSubmit={handleSavePersonalInfo} className="swl-subview-wrap">
              <div className="swl-card-white" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {/* Photo Upload Section */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingBottom: 10, borderBottom: '1px solid #F3EDDF' }}>
                  <UserAvatar
                    name={name}
                    photoURL={profilePhoto}
                    size={56}
                    fontSize="1.4rem"
                    border="2.5px solid #23409A"
                  />
                  <div>
                    <label
                      htmlFor="emp-photo-input-subview"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '6px 12px',
                        background: '#EEF2FA',
                        border: '1px solid #C3CFEA',
                        borderRadius: 8,
                        fontSize: '0.72rem',
                        fontWeight: 500,
                        color: '#23409A',
                        cursor: 'pointer'
                      }}
                    >
                      <Glyph k="camera" /> {photoUploading ? 'Saving...' : 'Upload New Photo'}
                      <input
                        id="emp-photo-input-subview"
                        type="file"
                        accept="image/*"
                        disabled={photoUploading}
                        style={{ display: 'none' }}
                        onChange={handlePhotoSelected}
                      />
                    </label>
                    <div style={{ fontSize: '0.62rem', color: '#6E6658', marginTop: 4 }}>
                      Supported formats: JPG, PNG, WebP
                    </div>
                  </div>
                </div>

                <div>
                  <label className="swl-input-label">Full Name</label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="swl-input-field"
                    placeholder="Enter your name"
                  />
                </div>

                <div>
                  <label className="swl-input-label">Work Email (Registered)</label>
                  <input
                    type="email"
                    disabled
                    value={user?.email || ''}
                    className="swl-input-field"
                    style={{ background: '#FAF6EC', color: '#6E6658' }}
                  />
                </div>

                <div>
                  <label className="swl-input-label">Mobile Number</label>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="swl-input-field"
                    placeholder="+91 98765 43210"
                  />
                </div>

                <div>
                  <label className="swl-input-label">Department / Designation</label>
                  <input
                    type="text"
                    value={editDept}
                    onChange={(e) => setEditDept(e.target.value)}
                    className="swl-input-field"
                    placeholder="Software Engineering"
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="swl-input-label">Employee ID</label>
                    <input
                      type="text"
                      disabled
                      value={empId}
                      className="swl-input-field"
                      style={{ background: '#FAF6EC', color: '#6E6658' }}
                    />
                  </div>
                  <div>
                    <label className="swl-input-label">Joining Date</label>
                    <input
                      type="text"
                      disabled
                      value={joinDate}
                      className="swl-input-field"
                      style={{ background: '#FAF6EC', color: '#6E6658' }}
                    />
                  </div>
                </div>
              </div>

              {infoMsg && (
                <div style={{ padding: '8px 12px', borderRadius: 8, fontSize: '0.74rem', fontWeight: 500, background: infoMsg.startsWith('✓') ? '#EDF5EF' : '#F6DCD8', color: infoMsg.startsWith('✓') ? '#23683D' : '#A82F22' }}>
                  {infoMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={infoSaving}
                className="swl-btn-login"
                style={{ marginTop: 4 }}
              >
                {infoSaving ? 'Saving Updates…' : 'Save Personal Details'}
              </button>
            </form>
          </div>
        )}

        {/* SUBVIEW 3: CONTACT ADMIN (OFFICIAL ADMIN EMAIL GIVEN) */}
        {subview === 'contact_admin' && (
          <div>
            <div className="swl-subview-header">
              <button
                type="button"
                className="swl-nav-back-btn"
                onClick={() => setSubview('menu')}
              >
                <Icons.BackArrow />
              </button>
              <h4 className="swl-subview-title">Contact Administrator</h4>
              <div style={{ width: 18 }} />
            </div>

            <div className="swl-subview-wrap">
              {/* Prominent Official Admin Email Card */}
              <div className="swl-contact-card">
                <div className="swl-contact-card-top">
                  <div className="swl-contact-icon-bubble"><Glyph k="mail" /></div>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: '#172A66', fontWeight: 600 }}>
                      Official HR &amp; Admin Email
                    </div>
                    <div className="swl-contact-email-badge">
                      {ADMIN_OFFICIAL_EMAIL}
                    </div>
                    <div style={{ fontSize: '0.64rem', color: '#3D5AAE', marginTop: 2 }}>
                      Replies typically within 24 business hours
                    </div>
                  </div>
                </div>

                <a
                  href={`mailto:${ADMIN_OFFICIAL_EMAIL}?subject=Attendance%20Portal%20Inquiry%20-%20${encodeURIComponent(name)}`}
                  className="swl-btn-email-action"
                >
                  <span><Glyph k="mail" /></span>
                  <span>Send Direct Email to Administrator</span>
                </a>
              </div>

              {/* In-App Query Message Form */}
              <form onSubmit={handleSendAdminQuery} className="swl-card-white" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <h4 style={{ margin: 0, fontSize: '0.82rem', fontWeight: 600, color: '#1E1A14' }}>
                  Send Quick Inquiry to Admin
                </h4>

                <div>
                  <label className="swl-input-label">Subject</label>
                  <input
                    type="text"
                    required
                    value={querySubject}
                    onChange={(e) => setQuerySubject(e.target.value)}
                    className="swl-input-field"
                    placeholder="e.g. Punch adjustment / Profile query"
                  />
                </div>

                <div>
                  <label className="swl-input-label">Message Details</label>
                  <textarea
                    rows={4}
                    required
                    value={queryMessage}
                    onChange={(e) => setQueryMessage(e.target.value)}
                    className="swl-input-field"
                    placeholder="Explain your query or issue for the administrator..."
                    style={{ resize: 'none' }}
                  />
                </div>

                {queryMsg && (
                  <div style={{ padding: '8px 12px', borderRadius: 8, fontSize: '0.74rem', fontWeight: 500, background: queryMsg.startsWith('✓') ? '#EDF5EF' : '#F6DCD8', color: queryMsg.startsWith('✓') ? '#23683D' : '#A82F22' }}>
                    {queryMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={querySending}
                  className="swl-btn-login"
                  style={{ marginTop: 2 }}
                >
                  {querySending ? 'Submitting Message…' : 'Submit Query to Admin'}
                </button>
              </form>

              {/* Company Admin Support Info */}
              <div style={{ background: '#FAF6EC', border: '1px solid #E6DCC8', borderRadius: 12, padding: '10px 12px', fontSize: '0.7rem', color: '#6E6658' }}>
                <div style={{ fontWeight: 600, color: '#1E1A14', marginBottom: 2 }}>Softwind Labs Corporate Helpdesk</div>
                <div>Office Hours: {officeTiming?.workDays || 'Mon–Sat'}, {formatTime24to12(officeTiming?.startTime || '09:00')} – {formatTime24to12(officeTiming?.endTime || '18:00')} IST</div>
                <div>Urgent Helpline: +91 (011) 4567-8900</div>
              </div>
            </div>
          </div>
        )}

        {/* SUBVIEW 4: CHANGE PASSWORD */}
        {subview === 'change_password' && (
          <div>
            <div className="swl-subview-header">
              <button
                type="button"
                className="swl-nav-back-btn"
                onClick={() => setSubview('menu')}
              >
                <Icons.BackArrow />
              </button>
              <h4 className="swl-subview-title">Change Password</h4>
              <div style={{ width: 18 }} />
            </div>

            <form onSubmit={handleChangePassword} className="swl-subview-wrap">
              <div className="swl-card-white" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {/* Current Password Field with Eye Toggle */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <label className="swl-input-label" style={{ margin: 0 }}>Current Password</label>
                    <button
                      type="button"
                      disabled={resetSending}
                      onClick={handleSendResetEmail}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#23409A',
                        fontSize: '0.68rem',
                        fontWeight: 500,
                        cursor: 'pointer',
                        padding: 0
                      }}
                    >
                      {resetSending ? 'Sending link…' : 'Forgot password?'}
                    </button>
                  </div>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showCurrentPwd ? 'text' : 'password'}
                      name="user_current_token"
                      autoComplete="current-password"
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="swl-input-field"
                      placeholder="Enter your current password"
                      style={{ paddingRight: 36 }}
                    />
                    <button
                      type="button"
                      aria-label={showCurrentPwd ? 'Hide password' : 'Show password'}
                      onClick={() => setShowCurrentPwd(!showCurrentPwd)}
                      style={{
                        position: 'absolute',
                        right: 8,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        padding: 4,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: showCurrentPwd ? '#23409A' : '#9B9282'
                      }}
                    >
                      {showCurrentPwd ? <Icons.EyeOff /> : <Icons.Eye />}
                    </button>
                  </div>
                </div>

                {/* New Password Field with Eye Toggle */}
                <div>
                  <label className="swl-input-label">New Password</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showNewPwd ? 'text' : 'password'}
                      name="user_new_token"
                      autoComplete="new-password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="swl-input-field"
                      placeholder="Minimum 6 characters"
                      style={{ paddingRight: 36 }}
                    />
                    <button
                      type="button"
                      aria-label={showNewPwd ? 'Hide password' : 'Show password'}
                      onClick={() => setShowNewPwd(!showNewPwd)}
                      style={{
                        position: 'absolute',
                        right: 8,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        padding: 4,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: showNewPwd ? '#23409A' : '#9B9282'
                      }}
                    >
                      {showNewPwd ? <Icons.EyeOff /> : <Icons.Eye />}
                    </button>
                  </div>
                </div>

                {/* Confirm New Password Field with Eye Toggle */}
                <div>
                  <label className="swl-input-label">Confirm New Password</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showConfirmPwd ? 'text' : 'password'}
                      name="user_confirm_token"
                      autoComplete="new-password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="swl-input-field"
                      placeholder="Re-type new password"
                      style={{ paddingRight: 36 }}
                    />
                    <button
                      type="button"
                      aria-label={showConfirmPwd ? 'Hide password' : 'Show password'}
                      onClick={() => setShowConfirmPwd(!showConfirmPwd)}
                      style={{
                        position: 'absolute',
                        right: 8,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        padding: 4,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: showConfirmPwd ? '#23409A' : '#9B9282'
                      }}
                    >
                      {showConfirmPwd ? <Icons.EyeOff /> : <Icons.Eye />}
                    </button>
                  </div>
                </div>
              </div>

              {pwdMsg && (
                <div style={{ padding: '8px 12px', borderRadius: 8, fontSize: '0.74rem', fontWeight: 500, background: pwdMsg.startsWith('✓') ? '#EDF5EF' : '#F6DCD8', color: pwdMsg.startsWith('✓') ? '#23683D' : '#A82F22' }}>
                  {pwdMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={pwdSaving}
                className="swl-btn-login"
                style={{ marginTop: 4 }}
              >
                {pwdSaving ? 'Updating Password…' : 'Save New Password'}
              </button>
            </form>
          </div>
        )}

        {/* SUBVIEW 5: SETTINGS & WORKPLACE */}
        {subview === 'settings' && (
          <div>
            <div className="swl-subview-header">
              <button
                type="button"
                className="swl-nav-back-btn"
                onClick={() => setSubview('menu')}
              >
                <Icons.BackArrow />
              </button>
              <h4 className="swl-subview-title">Workplace & Network</h4>
              <div style={{ width: 18 }} />
            </div>

            <div className="swl-subview-wrap">
              <div className="swl-card-white" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <h4 style={{ margin: 0, fontSize: '0.82rem', fontWeight: 600, color: '#1E1A14' }}>
                  Office Geofence & Shift Rules
                </h4>
                <div style={{ fontSize: '0.74rem', color: '#544D41', lineHeight: 1.6 }}>
                  <div>• <strong>Allowed Radius:</strong> {officeConfig?.radiusMeters || 100} meters around headquarters</div>
                  <div>• <strong>Office Working Hours:</strong> {formatTime24to12(officeTiming?.startTime || '09:00')} – {formatTime24to12(officeTiming?.endTime || '18:00')} IST ({officeTiming?.workDays || 'Mon–Sat'})</div>
                  <div>• <strong>Grace Time:</strong> {officeTiming?.graceMinutes != null ? officeTiming.graceMinutes : 30} minutes grace period</div>
                  <div>• <strong>Verification Mode:</strong> Live Face Selfie + GPS Validation</div>
                </div>
              </div>

              <div className="swl-card-white" style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.72rem', color: '#6E6658' }}>
                <div style={{ fontWeight: 600, color: '#1E1A14' }}>Software Version</div>
                <div>Softwind Labs Attendance Core v2.4.0 (PWA Ready)</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Nav */}
      <div className="swl-mobile-nav">
        <div className="swl-nav-item" onClick={() => onNavigate('emp_home')}>
          <Icons.Home active={false} />
          <span>Home</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('emp_history')}>
          <Icons.Attendance active={false} />
          <span>Attendance</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('emp_leave')}>
          <Icons.Leave active={false} />
          <span>Leave</span>
        </div>
        <div className="swl-nav-item active" onClick={() => onNavigate('emp_profile')}>
          <Icons.Profile active={true} />
          <span>Profile</span>
        </div>
      </div>
    </div>
  )
}

/* =========================================================================
   7. LIVE ADMIN DASHBOARD SCREEN (SCREEN 9)
   ========================================================================= */
function LiveAdminDashboardScreen({ onNavigate, onOpenGeofence, onOpenTiming, onOpenWhatsAppReport, onOpenAttendanceModal, onViewSelfie, officeTiming }) {
  const { user, profile } = useAuth()
  const { pushPermission, requestPushPermission } = useNotifications()
  const todayKey = todayDateKey()
  const [totalEmployees, setTotalEmployees] = useState(0)
  const [presentEmployees, setPresentEmployees] = useState(0)
  const [pendingLeavesCount, setPendingLeavesCount] = useState(0)
  const [todayPunches, setTodayPunches] = useState([])

  const lateEmployees = useMemo(() => {
    return todayPunches.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
  }, [todayPunches, officeTiming])

  const cutoffDisplay = useMemo(() => {
    try {
      const [h, m] = (officeTiming?.startTime || '09:00').split(':').map(Number)
      const totalM = h * 60 + m + Number(officeTiming?.graceMinutes != null ? officeTiming.graceMinutes : 30)
      const cutoffH = Math.floor(totalM / 60) % 24
      const cutoffM = totalM % 60
      return formatTime24to12(`${String(cutoffH).padStart(2, '0')}:${String(cutoffM).padStart(2, '0')}`)
    } catch {
      return '09:30 AM'
    }
  }, [officeTiming])

  // Listen to live users and today attendance
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return

    const unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
      const allUsers = snap.docs.map(d => ({ uid: d.id, ...d.data() }))
      // Exclude Admin: Admin is a manager, not a worker whose attendance is tracked
      const workersOnly = allUsers.filter(u => !isUserAdmin(u))
      setTotalEmployees(workersOnly.length)
    })

    const qAtt = query(collection(db, 'attendance'), where('date', '==', todayKey))
    const unsubAtt = onSnapshot(qAtt, (snap) => {
      const records = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      // Only include worker attendance records, sorted by punch-in time ascending
      const workerRecords = records.filter(r => !isUserAdmin(r))
      workerRecords.sort((a, b) => {
        const aT = a.checkInTime?.seconds || (a.checkInTime ? new Date(a.checkInTime).getTime() : 0)
        const bT = b.checkInTime?.seconds || (b.checkInTime ? new Date(b.checkInTime).getTime() : 0)
        return aT - bT
      })
      setTodayPunches(workerRecords)
      setPresentEmployees(workerRecords.length)
      autoResolveMissingPunchOuts(workerRecords, officeTiming)
    })

    const qLeaves = query(collection(db, 'leaves'), where('status', '==', 'pending'))
    const unsubLeaves = onSnapshot(qLeaves, (snap) => {
      setPendingLeavesCount(snap.docs.length)
    })

    return () => {
      unsubUsers()
      unsubAtt()
      unsubLeaves()
    }
  }, [todayKey, officeTiming])

  const absentEmployees = Math.max(0, totalEmployees - presentEmployees)
  const presentPct = totalEmployees > 0 ? Math.round((presentEmployees / totalEmployees) * 100) : 0

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Fixed Native Blue & White Admin Top App Bar */}
      <div className="swl-screen-top-nav swl-cover-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div
            onClick={onOpenGeofence}
            style={{
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 30,
              height: 30,
              borderRadius: 7,
              background: '#FFFFFF',
              color: '#3A342B',
              border: '1px solid #D3C6AC',
              boxShadow: 'none'
            }}
            title="Office Geofence Setup"
          >
            <Icons.LocationPin />
          </div>
          <div
            onClick={onOpenTiming}
            style={{
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 30,
              height: 30,
              borderRadius: 7,
              background: '#FFFFFF',
              color: '#3A342B',
              fontSize: '0.95rem',
              border: '1px solid #D3C6AC'
            }}
            title="Office Timings & Shift Setup"
          >
            <Glyph k="clock" />
          </div>
          <div
            onClick={onOpenWhatsAppReport}
            style={{
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 30,
              height: 30,
              borderRadius: 7,
              background: '#FFFFFF',
              color: '#3A342B',
              border: '1px solid #D3C6AC'
            }}
            title="Share Attendance Report to WhatsApp"
          >
            <Icons.WhatsApp size={15} color="#3A342B" />
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
          <div style={{ width: 24, height: 24, borderRadius: 7, background: '#FFFFFF', padding: 3, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img src="/softwind-logo.png" alt="SWL" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          </div>
          <span>Admin Dashboard</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            onClick={() => onNavigate('adm_approvals')}
            title="Pending Leave Approvals"
            style={{
              position: 'relative',
              width: 30,
              height: 30,
              borderRadius: 7,
              background: '#FFFFFF',
              border: '1px solid #D3C6AC',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#1E1A14',
              cursor: 'pointer',
              padding: 0,
              boxShadow: 'none'
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1E1A14" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            {pendingLeavesCount > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: -2,
                  right: -2,
                  width: 9,
                  height: 9,
                  background: '#BC3B2C',
                  borderRadius: '50%',
                  border: '2px solid #FFFFFF'
                }}
              />
            )}
          </button>
          <div onClick={() => onNavigate('adm_profile')} style={{ cursor: 'pointer' }} title="Admin Profile">
            <UserAvatar
              name={profile?.name || user?.displayName || 'Jai Chaturvedi'}
              photoURL={profile?.photoURL || user?.photoURL}
              size={30}
              fontSize="0.78rem"
              border="2px solid #FFFFFF"
            />
          </div>
        </div>
      </div>

      <div className="no-scrollbar" style={{ flex: 1, overflowY: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none' }}>

        {/* Pop-up Notification Permission Card */}
        {pushPermission !== 'granted' && pushPermission !== 'unsupported' && typeof window !== 'undefined' && 'Notification' in window && (
          <div
            style={{
              margin: '0 16px 10px 16px',
              background: '#EEF2FA',
              border: '1.5px solid #C3CFEA',
              borderRadius: 12,
              padding: '10px 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '1.25rem' }}><Glyph k="bell" /></span>
              <div>
                <div style={{ fontSize: '0.74rem', fontWeight: 600, color: '#29241D' }}>
                  Enable Pop-up Alerts
                </div>
                <div style={{ fontSize: '0.62rem', color: '#6E6658' }}>
                  Get real-time alerts on your phone when staff punches in
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={requestPushPermission}
              style={{
                background: '#23409A',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: 999,
                padding: '6px 12px',
                fontSize: '0.7rem',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap'
              }}
            >
              Allow
            </button>
          </div>
        )}

        {/* 4 Stats in 2x2 Grid */}
        <div className="swl-admin-stats-2x2">
          <div className="swl-admin-stat-card" onClick={() => onNavigate('adm_employees')} style={{ cursor: 'pointer' }}>
            <div className="swl-admin-stat-icon blue"><Glyph k="users" /></div>
            <div>
              <div style={{ fontSize: '0.65rem', color: '#6E6658' }}>Total Employees</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 600, color: '#1E1A14' }}>{totalEmployees}</div>
            </div>
          </div>

          <div className="swl-admin-stat-card">
            <div className="swl-admin-stat-icon green">✓</div>
            <div>
              <div style={{ fontSize: '0.65rem', color: '#6E6658' }}>Present</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 600, color: '#2F7D4B' }}>{presentEmployees}</div>
            </div>
          </div>

          <div className="swl-admin-stat-card">
            <div className="swl-admin-stat-icon red">✕</div>
            <div>
              <div style={{ fontSize: '0.65rem', color: '#6E6658' }}>Absent</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 600, color: '#BC3B2C' }}>{absentEmployees}</div>
            </div>
          </div>

          <div className="swl-admin-stat-card" onClick={onOpenTiming} style={{ cursor: 'pointer' }} title="Click to view/change Office Timings">
            <div className="swl-admin-stat-icon orange"><Glyph k="clock" /></div>
            <div>
              <div style={{ fontSize: '0.65rem', color: '#6E6658' }}>Late</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 600, color: '#6E4BAE' }}>{lateEmployees}</div>
            </div>
          </div>
        </div>

        {/* Today's Attendance Donut Card */}
        <div className="swl-summary-card" style={{ margin: '0 16px' }}>
          <div className="swl-summary-title">Today's Attendance</div>
          <div className="swl-donut-row">
            <div className="swl-donut-container">
              <svg className="swl-donut-svg" viewBox="0 0 36 36">
                <path
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="#E6DCC8"
                  strokeWidth="3.8"
                />
                <path
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="#2F7D4B"
                  strokeWidth="3.8"
                  strokeDasharray={`${presentPct}, 100`}
                />
              </svg>
              <div className="swl-donut-center-text" style={{ fontSize: '0.72rem' }}>
                {presentPct}%<br/>
                <span style={{ fontSize: '0.55rem', color: '#2F7D4B' }}>Present</span>
              </div>
            </div>
            <div className="swl-donut-legend">
              <div className="swl-legend-row"><span className="swl-dot green"></span> Present {presentEmployees}</div>
              <div className="swl-legend-row"><span className="swl-dot red"></span> Absent {absentEmployees}</div>
              <div className="swl-legend-row"><span className="swl-dot yellow"></span> Late {lateEmployees}</div>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div style={{ margin: '14px 16px 8px 16px', fontSize: '0.82rem', fontWeight: 600, color: '#1E1A14', letterSpacing: '-0.01em' }}>Quick Actions</div>
        <div className="swl-quick-actions-grid">
          <div className="swl-action-btn-card" onClick={onOpenWhatsAppReport} title="Generate & send attendance report to WhatsApp group">
            <div className="swl-action-icon-wrap" style={{ background: '#DCEBE0', color: '#23683D' }}>
              <Icons.WhatsApp size={22} color="#23683D" />
            </div>
            <span>WhatsApp Report</span>
          </div>

          <div className="swl-action-btn-card" onClick={() => onOpenAttendanceModal && onOpenAttendanceModal({ mode: 'add' })} title="Manual punch entry if employee forgot">
            <div className="swl-action-icon-wrap" style={{ background: '#EEF2FA', color: '#172A66' }}><Glyph k="timer" /></div>
            <span>Manual Punch</span>
          </div>

          <div className="swl-action-btn-card" onClick={() => onNavigate('adm_employees')}>
            <div className="swl-action-icon-wrap" style={{ background: '#EDF5EF', color: '#23683D' }}>
              <Icons.Employees active={true} />
            </div>
            <span>Manage Employees</span>
          </div>

          <div className="swl-action-btn-card" onClick={() => onNavigate('adm_approvals')}>
            <div className="swl-action-icon-wrap" style={{ background: '#EEF2FA', color: '#23409A' }}>
              <Icons.Leave active={true} />
            </div>
            <span>Leave Approvals</span>
            {pendingLeavesCount > 0 && <div className="swl-action-badge">{pendingLeavesCount}</div>}
          </div>

          <div className="swl-action-btn-card" onClick={() => onNavigate('adm_reports')}>
            <div className="swl-action-icon-wrap" style={{ background: '#F4F0FA', color: '#5B3E9E' }}>
              <Icons.Reports active={true} />
            </div>
            <span>Reports</span>
          </div>

          <div className="swl-action-btn-card" onClick={onOpenGeofence}>
            <div className="swl-action-icon-wrap" style={{ background: '#EEF2FA', color: '#23409A' }}>
              <Icons.LocationPin />
            </div>
            <span>Office Geofence</span>
          </div>

          <div className="swl-action-btn-card" onClick={onOpenTiming} title="Set office shift hours and late grace period">
            <div className="swl-action-icon-wrap" style={{ background: '#E9E1F5', color: '#5B3E9E' }}><Glyph k="clock" /></div>
            <span>Office Timings</span>
          </div>
        </div>

        {/* 📍 Today's Punch Feed */}
        <div style={{ margin: '14px 16px 8px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 600, color: '#1E1A14', letterSpacing: '-0.01em' }}>
            Today's Punches ({todayPunches.length})
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={() => onOpenAttendanceModal && onOpenAttendanceModal({ mode: 'add' })}
              style={{
                border: 'none',
                background: '#5E1F24',
                color: '#FFFFFF',
                fontSize: '0.70rem',
                fontWeight: 500,
                padding: '5px 12px',
                borderRadius: 4,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                boxShadow: 'none',
                transition: 'transform 0.1s ease'
              }}
            >
              + Add Punch
            </button>
            <span
              style={{ fontSize: '0.68rem', color: '#172A66', fontWeight: 500, cursor: 'pointer' }}
              onClick={() => onNavigate('adm_reports')}
            >
              All Reports &gt;
            </span>
          </div>
        </div>

        <div style={{ margin: '0 16px', display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 16 }}>
          {todayPunches.length === 0 ? (
            <div style={{ background: '#FFFFFF', border: '1px dashed #D3C6AC', borderRadius: 12, padding: '14px', textAlign: 'center', fontSize: '0.72rem', color: '#9B9282' }}>
              No punch records yet today.
            </div>
          ) : (
            todayPunches.map((punch) => {
              const inUrl = punch.checkInSelfieUrl || punch.checkInPhotoUrl || punch.selfieUrl
              const outUrl = punch.checkOutSelfieUrl || punch.checkOutPhotoUrl
              const loc = punch.checkInLocation || punch.location
              return (
                <div key={punch.id} className="swl-punch-feed-card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {inUrl || outUrl ? (
                      <SelfiePairThumbs
                        inUrl={inUrl}
                        outUrl={outUrl}
                        onViewSelfie={onViewSelfie}
                        date={punch.date}
                        name={punch.name}
                        inLoc={punch.checkInLocation}
                        outLoc={punch.checkOutLocation}
                        inTime={punch.checkInTime ? formatTime(punch.checkInTime) : ''}
                        outTime={punch.checkOutTime ? formatTime(punch.checkOutTime) : ''}
                        size={34}
                      />
                    ) : (
                      <UserAvatar
                        name={punch.name || punch.email}
                        photoURL={punch.photoURL}
                        size={34}
                        fontSize="0.75rem"
                      />
                    )}
                    <div>
                      <p style={{ margin: '0 0 2px 0', fontSize: '0.78rem', fontWeight: 600, color: '#1E1A14' }}>
                        {punch.name || punch.email?.split('@')[0] || 'Employee'}
                      </p>
                      <p style={{ margin: 0, fontSize: '0.66rem', color: '#6E6658' }}>
                        In: {punch.checkInTime ? formatTime(punch.checkInTime) : '--'}
                        {punch.checkOutTime ? ` • Out: ${formatTime(punch.checkOutTime)}` : ''}
                      </p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                    {(() => {
                      const punchLate = getAttendanceLateInfo(punch, officeTiming)
                      return (
                        <span className={`swl-badge-pill ${punchLate.isLate ? 'yellow' : 'green'}`}>
                          {punchLate.isLate
                            ? (punch.checkOutTime ? 'Out (Late)' : `Late${punchLate.lateText ? ' (+' + punchLate.lateText + ')' : ''}`)
                            : (punch.checkOutTime ? 'Out' : 'Present')}
                        </span>
                      )
                    })()}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <LocationBtn location={loc} />
                      <button
                        type="button"
                        onClick={() => onOpenAttendanceModal && onOpenAttendanceModal({ mode: 'edit', record: punch })}
                        title="Edit Attendance"
                        style={{
                          border: 'none',
                          background: '#EEF2FA',
                          color: '#172A66',
                          borderRadius: 999,
                          padding: '4px 10px',
                          fontSize: '0.68rem',
                          fontWeight: 500,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)',
                          transition: 'transform 0.1s ease'
                        }}
                      >
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>
                        </svg>
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = window.confirm(`Are you sure you want to delete today's attendance record for ${punch.name || 'Employee'}?`)
                          if (ok && isFirebaseConfigured && db) {
                            try {
                              await deleteDoc(doc(db, 'attendance', punch.id))
                            } catch (e) {
                              alert('Delete error: ' + e.message)
                            }
                          }
                        }}
                        title="Delete Attendance Record"
                        style={{
                          border: 'none',
                          background: '#F6DCD8',
                          color: '#A82F22',
                          borderRadius: 999,
                          padding: '4px 10px',
                          fontSize: '0.68rem',
                          fontWeight: 500,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)',
                          transition: 'transform 0.1s ease'
                        }}
                      >
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6"/>
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        </svg>
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Admin Bottom Nav with 5 tabs */}
      <div className="swl-mobile-nav">
        <div className="swl-nav-item active" onClick={() => onNavigate('adm_dashboard')}>
          <Icons.Dashboard active={true} />
          <span>Dashboard</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_employees')}>
          <Icons.Employees active={false} />
          <span>Employees</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_approvals')}>
          <Icons.Leave active={false} />
          <span>Leave</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_reports')}>
          <Icons.Reports active={false} />
          <span>Reports</span>
        </div>
        <div className="swl-nav-item" onClick={onOpenWhatsAppReport} title="WhatsApp Report">
          <Icons.WhatsApp size={22} color="#23683D" />
          <span style={{ color: '#23683D', fontWeight: 500 }}>WhatsApp</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_profile')}>
          <Icons.Profile active={false} />
          <span>Profile</span>
        </div>
      </div>
    </div>
  )
}

/* =========================================================================
   8. LIVE ADMIN EMPLOYEES SCREEN (SCREEN 10) - LIST, SEARCH & ADD MEMBER
   ========================================================================= */
function LiveAdminEmployeesScreen({ onNavigate, onSelectEmployee, officeTiming, onOpenWhatsAppReport }) {
  const todayKey = todayDateKey()
  const [users, setUsers] = useState([])
  const [todayAtt, setTodayAtt] = useState([])
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)
  const [empToDelete, setEmpToDelete] = useState(null)
  const [actionNotice, setActionNotice] = useState('')

  // Stream users and today attendance
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return

    const unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
      const list = snap.docs.map(d => ({ uid: d.id, ...d.data() }))
      setUsers(list)
    })

    const qAtt = query(collection(db, 'attendance'), where('date', '==', todayKey))
    const unsubAtt = onSnapshot(qAtt, (snap) => {
      setTodayAtt(snap.docs.map(d => d.data()))
    })

    return () => {
      unsubUsers()
      unsubAtt()
    }
  }, [todayKey])

  // Combine user info with account status and today's attendance status
  const employeesWithStatus = useMemo(() => {
    return users.map((u, i) => {
      const isAdminAccount = isUserAdmin(u)
      const att = todayAtt.find(a => a.uid === u.uid)
      let attStatus = 'Absent'
      let isLate = false
      let lateText = ''
      let lateMinutes = 0
      if (isAdminAccount) {
        attStatus = 'Admin' // Admin is NEVER 'Absent' or 'Present'
      } else if (att) {
        const lateInfo = getAttendanceLateInfo(att, officeTiming)
        isLate = lateInfo.isLate
        lateText = lateInfo.lateText
        lateMinutes = lateInfo.lateMinutes
        if (isLate) {
          attStatus = att.checkOutTime ? 'Out (Late)' : (lateText ? `Late (+${lateText})` : 'Late')
        } else if (att.checkOutTime) {
          attStatus = 'Completed'
        } else {
          attStatus = 'Present'
        }
      }
      const isAccountDisabled = u.status === 'disabled' || Boolean(u.disabled)
      return {
        ...u,
        name: u.name || u.email?.split('@')[0] || (isAdminAccount ? 'Admin' : 'Employee'),
        role: isAdminAccount ? 'Administrator' : (u.role || 'Staff Member'),
        isAdmin: isAdminAccount,
        attStatus,
        status: attStatus,
        isLate,
        lateText,
        lateMinutes,
        att,
        isAccountDisabled,
        accountStatus: isAccountDisabled ? 'disabled' : 'active',
        photoURL: u.photoURL || null,
        avatar: u.photoURL || null
      }
    })
  }, [users, todayAtt, officeTiming])

  const filtered = employeesWithStatus.filter((emp) => {
    let matchesFilter = true
    if (filter === 'Active') matchesFilter = !emp.isAccountDisabled
    else if (filter === 'Disabled') matchesFilter = emp.isAccountDisabled
    else if (filter === 'Present') matchesFilter = !emp.isAdmin && Boolean(emp.att) && !emp.isLate
    else if (filter === 'Absent') matchesFilter = !emp.isAdmin && !emp.att
    else if (filter === 'Late') matchesFilter = !emp.isAdmin && emp.isLate

    const matchesSearch = emp.name.toLowerCase().includes(search.toLowerCase()) ||
                          (emp.email && emp.email.toLowerCase().includes(search.toLowerCase()))
    return matchesFilter && matchesSearch
  })

  async function handleToggleStatus(e, emp) {
    e.stopPropagation()
    const newStatus = emp.isAccountDisabled ? 'active' : 'disabled'
    try {
      if (isFirebaseConfigured && db) {
        await updateDoc(doc(db, 'users', emp.uid), {
          status: newStatus,
          disabled: newStatus === 'disabled',
          updatedAt: serverTimestamp()
        })
      }
      setActionNotice(`✓ ${emp.name} account set to ${newStatus.toUpperCase()}`)
      setTimeout(() => setActionNotice(''), 2500)
    } catch (err) {
      alert('Error updating user status: ' + (err.message || 'Permission denied'))
    }
  }

  async function handleConfirmDelete() {
    if (!empToDelete) return
    const target = empToDelete
    setEmpToDelete(null)
    try {
      if (isFirebaseConfigured && db) {
        await deleteDoc(doc(db, 'users', target.uid))
      }
      setActionNotice(`Permanently deleted profile for ${target.name}`)
      setTimeout(() => setActionNotice(''), 2500)
    } catch (err) {
      alert('Error deleting user: ' + (err.message || 'Permission denied'))
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <div className="no-scrollbar" style={{ flex: 1, overflowY: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        <div className="swl-screen-top-nav">
          <button className="swl-nav-back-btn" onClick={() => onNavigate('adm_dashboard')}>
            <Icons.BackArrow />
          </button>
          <span>Employees</span>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            style={{
              background: '#23409A',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '8px',
              padding: '4px 10px',
              fontSize: '0.74rem',
              fontWeight: 500,
              cursor: 'pointer'
            }}
          >
            + Add
          </button>
        </div>

        {/* Action toast */}
        {actionNotice && (
          <div style={{ margin: '6px 16px 0 16px', background: '#EDF5EF', border: '1px solid #BAD7C2', color: '#164428', padding: '6px 10px', borderRadius: 8, fontSize: '0.72rem', fontWeight: 500 }}>
            {actionNotice}
          </div>
        )}

        {/* Search */}
        <div style={{ padding: '8px 16px 4px 16px' }}>
          <div className="swl-input-box" style={{ padding: '8px 12px' }}>
            <Icons.Search />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or email..."
            />
          </div>
        </div>

        {/* Filter Chips */}
        <div className="swl-filter-chips">
          {['All', 'Active', 'Disabled', 'Present', 'Absent', 'Late'].map((f) => {
            let count = employeesWithStatus.length
            if (f === 'Active') count = employeesWithStatus.filter(e => !e.isAccountDisabled).length
            else if (f === 'Disabled') count = employeesWithStatus.filter(e => e.isAccountDisabled).length
            else if (f === 'Present') count = employeesWithStatus.filter(e => !e.isAdmin && Boolean(e.att) && !e.isLate).length
            else if (f === 'Absent') count = employeesWithStatus.filter(e => !e.isAdmin && !e.att).length
            else if (f === 'Late') count = employeesWithStatus.filter(e => !e.isAdmin && e.isLate).length

            return (
              <button
                key={f}
                className={`swl-filter-chip ${filter === f ? 'active' : ''}`}
                onClick={() => setFilter(f)}
              >
                {f} ({count})
              </button>
            )
          })}
        </div>

        {/* Employee List */}
        <div className="swl-emp-list" style={{ paddingBottom: 16 }}>
          {filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px', color: '#9B9282', fontSize: '0.78rem' }}>
              No employees match the selected filter.
            </div>
          ) : (
            filtered.map((emp) => {
              const isAccDisabled = emp.isAccountDisabled
              return (
                <div
                  key={emp.uid}
                  className="swl-emp-item"
                  onClick={() => onSelectEmployee(emp)}
                  style={{
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '9px 12px',
                    opacity: isAccDisabled ? 0.8 : 1,
                    borderLeft: isAccDisabled ? '3px solid #BC3B2C' : '3px solid #2F7D4B'
                  }}
                >
                  <div className="swl-emp-item-left" style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
                    <UserAvatar name={emp.name} photoURL={emp.photoURL || emp.avatar} size={36} />
                    <div style={{ minWidth: 0, overflow: 'hidden' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <p className="swl-emp-name" style={{ margin: 0, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                          {emp.name}
                        </p>
                        {isAccDisabled ? (
                          <span style={{ background: '#F6DCD8', color: '#8C261B', fontSize: '0.58rem', fontWeight: 600, padding: '1px 5px', borderRadius: 4 }}>
                            Disabled
                          </span>
                        ) : (
                          <span style={{ background: '#EDF5EF', color: '#1C5532', fontSize: '0.58rem', fontWeight: 600, padding: '1px 5px', borderRadius: 4 }}>
                            Active
                          </span>
                        )}
                      </div>
                      <p className="swl-emp-sub" style={{ margin: 0 }}>{emp.role}</p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }} onClick={(e) => e.stopPropagation()}>
                    {emp.isAdmin ? (
                      <span className="swl-badge-pill" style={{ background: '#EEF2FA', color: '#23409A', fontSize: '0.62rem', fontWeight: 600 }}>
                        Administrator
                      </span>
                    ) : (
                      <span className={`swl-badge-pill ${emp.isLate ? 'yellow' : (emp.status === 'Absent' ? 'red' : 'green')}`} style={{ fontSize: '0.62rem' }}>
                        {emp.status}
                      </span>
                    )}

                    {!emp.isAdmin && (
                      <>
                        {/* Quick Disable / Enable Toggle Button */}
                        <button
                          type="button"
                          onClick={(e) => handleToggleStatus(e, emp)}
                          title={isAccDisabled ? 'Click to Enable Account' : 'Click to Disable Account'}
                          style={{
                            background: isAccDisabled ? '#EDF5EF' : '#FBEEEC',
                            color: isAccDisabled ? '#23683D' : '#A82F22',
                            border: isAccDisabled ? '1px solid #BAD7C2' : '1px solid #ECB9B1',
                            borderRadius: 6,
                            padding: '3px 7px',
                            fontSize: '0.62rem',
                            fontWeight: 600,
                            cursor: 'pointer'
                          }}
                        >
                          {isAccDisabled ? 'Enable' : 'Disable'}
                        </button>

                        {/* Quick Delete Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setEmpToDelete(emp)
                          }}
                          title={`Permanently delete profile for ${emp.name}`}
                          style={{
                            background: '#FAF6EC',
                            color: '#6E6658',
                            border: '1px solid #E6DCC8',
                            borderRadius: 6,
                            padding: '3px 6px',
                            fontSize: '0.68rem',
                            cursor: 'pointer'
                          }}
                        >
                          <Glyph k="trash" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>
      </div>

      {/* Admin Bottom Nav with 5 tabs */}
      <div className="swl-mobile-nav">
        <div className="swl-nav-item" onClick={() => onNavigate('adm_dashboard')}>
          <Icons.Dashboard active={false} />
          <span>Dashboard</span>
        </div>
        <div className="swl-nav-item active" onClick={() => onNavigate('adm_employees')}>
          <Icons.Employees active={true} />
          <span>Employees</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_approvals')}>
          <Icons.Leave active={false} />
          <span>Leave</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_reports')}>
          <Icons.Reports active={false} />
          <span>Reports</span>
        </div>
        <div className="swl-nav-item" onClick={onOpenWhatsAppReport} title="WhatsApp Report">
          <Icons.WhatsApp size={22} color="#23683D" />
          <span style={{ color: '#23683D', fontWeight: 500 }}>WhatsApp</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_profile')}>
          <Icons.Profile active={false} />
          <span>Profile</span>
        </div>
      </div>

      {/* Add Employee Modal */}
      {showAddModal && (
        <LiveAddEmployeeModal onClose={() => setShowAddModal(false)} />
      )}

      {/* Delete Confirmation Modal */}
      {empToDelete && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(30, 26, 20, 0.7)',
            backdropFilter: 'blur(3px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={() => setEmpToDelete(null)}
        >
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: 12,
              padding: '22px 20px',
              maxWidth: 320,
              width: '100%',
              boxShadow: '0 8px 24px rgba(30, 26, 20, 0.12)',
              textAlign: 'center'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontSize: '2.4rem', marginBottom: 6 }}><Glyph k="trash" /></div>
            <h3 style={{ margin: '0 0 6px 0', fontSize: '1rem', fontWeight: 600, color: '#1E1A14' }}>
              Delete Employee?
            </h3>
            <p style={{ margin: '0 0 16px 0', fontSize: '0.74rem', color: '#6E6658', lineHeight: 1.5 }}>
              Are you sure you want to permanently delete profile for <strong>{empToDelete.name || empToDelete.email}</strong>?
              <br />
              <span style={{ color: '#BC3B2C', fontWeight: 600 }}>This action cannot be undone.</span>
            </p>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={() => setEmpToDelete(null)}
                style={{
                  flex: 1,
                  padding: '9px',
                  background: '#F3EDDF',
                  color: '#544D41',
                  border: 'none',
                  borderRadius: 10,
                  fontSize: '0.76rem',
                  fontWeight: 500,
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                style={{
                  flex: 1,
                  padding: '9px',
                  background: '#BC3B2C',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: 10,
                  fontSize: '0.76rem',
                  fontWeight: 500,
                  cursor: 'pointer'
                }}
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* =========================================================================
   9. LIVE ADMIN EMPLOYEE DETAILS (SCREEN 11) - PROFILE, ACCESS CONTROL & RECORDS
   ========================================================================= */
function LiveEmployeeDetailsScreen({ employee, onNavigate, onViewSelfie, origin, officeTiming, onOpenAttendanceModal, onOpenWhatsAppReport }) {
  const { resetEmployeeDeviceBinding } = useAuth()
  const [deviceResetting, setDeviceResetting] = useState(false)
  const [empPhotoUploading, setEmpPhotoUploading] = useState(false)
  const [tab, setTab] = useState('schedule') // 'schedule' | 'attendance' | 'leave'
  const [records, setRecords] = useState([])
  const [leaves, setLeaves] = useState([])
  const [userDoc, setUserDoc] = useState(employee)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [statusUpdating, setStatusUpdating] = useState(false)
  const [detailNotice, setDetailNotice] = useState('')
  const [selectedMonth, setSelectedMonth] = useState(() => monthKey())
  const availableMonths = useMemo(() => getAvailableMonthKeys(), [])

  useEffect(() => {
    if (!employee?.uid || !isFirebaseConfigured || !db) return
    const unsub = onSnapshot(doc(db, 'users', employee.uid), (docSnap) => {
      if (docSnap.exists()) {
        setUserDoc({ uid: docSnap.id, ...docSnap.data() })
      }
    })
    return () => unsub()
  }, [employee?.uid])

  useEffect(() => {
    if (!employee?.uid || !isFirebaseConfigured || !db) return
    const q = query(
      collection(db, 'attendance'),
      where('uid', '==', employee.uid),
      where('month', '==', selectedMonth)
    )
    const unsub = onSnapshot(q, (snap) => {
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      docs.sort((a, b) => {
        const dDiff = (a.date || '').localeCompare(b.date || '')
        if (dDiff !== 0) return dDiff
        const aT = a.checkInTime?.seconds || (a.checkInTime ? new Date(a.checkInTime).getTime() : 0)
        const bT = b.checkInTime?.seconds || (b.checkInTime ? new Date(b.checkInTime).getTime() : 0)
        return aT - bT
      })
      setRecords(docs)
    })
    return () => unsub()
  }, [employee?.uid, selectedMonth])

  useEffect(() => {
    if (!employee?.uid) return
    const unsub = subscribeLeaves((allLeaves) => {
      setLeaves(allLeaves.filter(l => l.uid === employee.uid))
    })
    return () => unsub()
  }, [employee?.uid])

  const name = userDoc?.name || employee?.name || 'Employee'
  const role = userDoc?.role || employee?.role || employee?.designation || 'Staff'
  const email = userDoc?.email || employee?.email || 'N/A'
  const phone = userDoc?.phone || employee?.phone || '+91 98765 43210'
  const empId = userDoc?.employeeId || employee?.employeeId || employee?.empId || 'SWL-1024'
  const isAccDisabled = userDoc?.status === 'disabled' || Boolean(userDoc?.disabled)

  const empScheduleData = useMemo(() => {
    return buildEmployeeSchedule(records, selectedMonth, {
      uid: userDoc?.uid || employee?.uid,
      name,
      joinDate: userDoc?.joinDate || employee?.joinDate || userDoc?.startDate || null
    })
  }, [records, selectedMonth, userDoc, employee, name])

  const monthHolidays = useMemo(() => {
    return getHolidaysInMonth(selectedMonth)
  }, [selectedMonth])

  async function handleToggleStatus() {
    if (statusUpdating || !userDoc?.uid) return
    setStatusUpdating(true)
    const newStatus = isAccDisabled ? 'active' : 'disabled'
    try {
      if (isFirebaseConfigured && db) {
        await updateDoc(doc(db, 'users', userDoc.uid), {
          status: newStatus,
          disabled: newStatus === 'disabled',
          updatedAt: serverTimestamp()
        })
      }
      setDetailNotice(`✓ Portal access updated to ${newStatus.toUpperCase()}`)
      setTimeout(() => setDetailNotice(''), 2500)
    } catch (err) {
      alert('Error toggling status: ' + (err.message || 'Permission denied'))
    } finally {
      setStatusUpdating(false)
    }
  }

  async function handleConfirmDelete() {
    if (!userDoc?.uid) return
    setShowDeleteModal(false)
    try {
      if (isFirebaseConfigured && db) {
        await deleteDoc(doc(db, 'users', userDoc.uid))
      }
      onNavigate(origin === 'adm_reports' ? 'adm_reports' : 'adm_employees')
    } catch (err) {
      alert('Error deleting employee: ' + (err.message || 'Permission denied'))
    }
  }

  async function handleResetDevice() {
    if (!userDoc?.uid || deviceResetting) return
    const confirmReset = window.confirm(
      `Are you sure you want to reset the registered device for ${name}?\n\nAfter reset, this employee can bind a new phone upon their next login and the previous device lock will be removed.`
    )
    if (!confirmReset) return

    setDeviceResetting(true)
    try {
      if (resetEmployeeDeviceBinding) {
        await resetEmployeeDeviceBinding(userDoc.uid)
      } else if (isFirebaseConfigured && db) {
        await updateDoc(doc(db, 'users', userDoc.uid), {
          boundDeviceId: null,
          boundDeviceFingerprint: null,
          boundHardwareModelId: null,
          boundDeviceName: null,
          boundPhoneModel: null,
          boundAt: null
        })
      }
      setUserDoc(prev => ({
        ...prev,
        boundDeviceId: null,
        boundDeviceFingerprint: null,
        boundHardwareModelId: null,
        boundDeviceName: null,
        boundPhoneModel: null,
        boundAt: null
      }))
      setDetailNotice('✓ Device link reset successfully! Employee ab naye phone se login kar sakta hai.')
      setTimeout(() => setDetailNotice(''), 3000)
    } catch (err) {
      alert('Error resetting device: ' + (err.message || 'Permission denied'))
    } finally {
      setDeviceResetting(false)
    }
  }

  async function handleAdminUploadEmployeePhoto(e) {
    const file = e.target.files?.[0]
    if (!file || !userDoc?.uid) return
    setEmpPhotoUploading(true)
    try {
      const base64Url = await processImageFile(file, 350, 350, 0.82)
      if (isFirebaseConfigured && db) {
        await updateDoc(doc(db, 'users', userDoc.uid), {
          photoURL: base64Url,
          updatedAt: serverTimestamp()
        })
      }
      setUserDoc(prev => ({ ...prev, photoURL: base64Url }))
      setDetailNotice('✓ Employee photo updated successfully!')
      setTimeout(() => setDetailNotice(''), 3000)
    } catch (err) {
      alert('Error updating photo: ' + (err.message || 'Please retry.'))
    } finally {
      setEmpPhotoUploading(false)
      if (e.target) e.target.value = ''
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <div className="no-scrollbar" style={{ flex: 1, overflowY: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        <div className="swl-screen-top-nav">
          <button
            className="swl-nav-back-btn"
            onClick={() => onNavigate(origin === 'adm_reports' ? 'adm_reports' : 'adm_employees')}
          >
            <Icons.BackArrow />
          </button>
          <span>Member Profile</span>
          <div style={{ width: 18 }} />
        </div>

        {/* Profile Card */}
        <div style={{ padding: '14px 16px', background: '#FFFFFF', margin: '10px 16px', borderRadius: 12, border: '1px solid #E6DCC8' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ position: 'relative' }}>
              <UserAvatar
                name={name}
                photoURL={userDoc?.photoURL || employee?.photoURL}
                size={52}
                fontSize="1.35rem"
                border={isAccDisabled ? '2px solid #BC3B2C' : '2px solid #23409A'}
              />
              <label
                htmlFor="admin-emp-photo-input"
                style={{
                  position: 'absolute',
                  bottom: -2,
                  right: -2,
                  background: '#23409A',
                  color: '#FFFFFF',
                  width: 22,
                  height: 22,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.62rem',
                  cursor: empPhotoUploading ? 'wait' : 'pointer',
                  border: '2px solid #FFFFFF',
                  boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)'
                }}
                title="Admin: Change employee photo"
              >
                {empPhotoUploading ? <Glyph k="clock" /> : <Glyph k="camera" />}
                <input
                  id="admin-emp-photo-input"
                  type="file"
                  accept="image/*"
                  disabled={empPhotoUploading}
                  style={{ display: 'none' }}
                  onChange={handleAdminUploadEmployeePhoto}
                />
              </label>
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 600, color: '#1E1A14' }}>{name}</h4>
                {isAccDisabled ? (
                  <span style={{ background: '#F6DCD8', color: '#8C261B', padding: '1px 6px', borderRadius: 4, fontSize: '0.6rem', fontWeight: 600 }}>
                    Disabled
                  </span>
                ) : (
                  <span style={{ background: '#EDF5EF', color: '#1C5532', padding: '1px 6px', borderRadius: 4, fontSize: '0.6rem', fontWeight: 600 }}>
                    Active
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 3 }}>
                <span style={{ background: '#EEF2FA', color: '#23409A', padding: '1px 6px', borderRadius: 4, fontSize: '0.62rem', fontWeight: 500 }}>
                  {empId}
                </span>
                <span style={{ fontSize: '0.68rem', color: '#6E6658' }}>{role}</span>
                <label
                  htmlFor="admin-emp-photo-input"
                  style={{
                    fontSize: '0.62rem',
                    color: '#23409A',
                    cursor: 'pointer',
                    fontWeight: 500,
                    textDecoration: 'underline'
                  }}
                >
                  {empPhotoUploading ? 'Saving...' : 'Change Photo'}
                </label>
              </div>
            </div>
          </div>

          <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: '0.68rem', color: '#544D41', background: '#FAF6EC', padding: '8px 10px', borderRadius: 8 }}>
            <div><Glyph k="mail" /> <strong>Email:</strong> {email}</div>
            <div><Glyph k="phone" /> <strong>Phone:</strong> {phone}</div>
          </div>
        </div>

        {/* Action notification */}
        {detailNotice && (
          <div style={{ margin: '0 16px 8px 16px', background: '#EDF5EF', border: '1px solid #BAD7C2', color: '#164428', padding: '7px 12px', borderRadius: 8, fontSize: '0.72rem', fontWeight: 500 }}>
            {detailNotice}
          </div>
        )}

        {/* 1 EMPLOYEE = 1 PHONE DEVICE BINDING MANAGEMENT CARD */}
        {(() => {
          const isBound = Boolean(userDoc?.boundDeviceId || userDoc?.boundHardwareModelId || userDoc?.boundDeviceFingerprint)
          const phoneModel = userDoc?.boundDeviceName || userDoc?.boundPhoneModel || 'Linked Mobile Phone'
          const hardwareId = userDoc?.boundHardwareModelId || userDoc?.boundDeviceFingerprint || ''

          return (
            <div style={{ margin: '0 16px 8px 16px', background: isBound ? '#EDF5EF' : '#F4F0FA', border: isBound ? '1px solid #BAD7C2' : '1px solid #D4C5EB', borderRadius: 12, padding: '12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: '1.2rem' }}><Glyph k="phone" /></span>
                  <div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 600, color: isBound ? '#164428' : '#3B2867' }}>
                      {isBound ? 'Registered Phone (Locked)' : 'No Phone Bound'}
                    </div>
                    <div style={{ fontSize: '0.64rem', color: isBound ? '#1C5532' : '#4A3282' }}>
                      {isBound ? phoneModel : 'Pending first employee login on personal phone'}
                    </div>
                  </div>
                </div>
                <span style={{
                  background: isBound ? '#DCEBE0' : '#E9E1F5',
                  color: isBound ? '#164428' : '#3B2867',
                  fontSize: '0.62rem',
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: 999
                }}>
                  {isBound ? '1 Phone Lock Active' : 'Unbound'}
                </span>
              </div>

              {isBound && (
                <div style={{ fontSize: '0.65rem', color: '#3A342B', background: '#FFFFFF', padding: '8px 10px', borderRadius: 8, border: '1px solid #E6DCC8', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div><strong>Phone Model:</strong> {phoneModel}</div>
                  {hardwareId && (
                    <div><strong>Hardware Model ID:</strong> <code style={{ fontSize: '0.65rem', background: '#F3EDDF', padding: '1px 5px', borderRadius: 4, color: '#1E1A14' }}>{hardwareId}</code></div>
                  )}
                  {userDoc?.boundDeviceId && (
                    <div style={{ wordBreak: 'break-all', color: '#6E6658' }}><strong>Device UUID:</strong> {userDoc.boundDeviceId}</div>
                  )}
                </div>
              )}

              {isBound ? (
                <button
                  type="button"
                  disabled={deviceResetting}
                  onClick={handleResetDevice}
                  style={{
                    width: '100%',
                    padding: '8px',
                    background: '#FBEEEC',
                    color: '#A82F22',
                    border: '1px solid #ECB9B1',
                    borderRadius: 8,
                    fontSize: '0.72rem',
                    fontWeight: 500,
                    cursor: 'pointer'
                  }}
                >
                  {deviceResetting ? 'Resetting Device Lock...' : 'Reset Device Binding (Employee Changed Phone)'}
                </button>
              ) : (
                <div style={{ fontSize: '0.64rem', color: '#4A3282', fontStyle: 'italic' }}>
                  Jab employee apne phone se pehli baar login karega, uska phone model aur hardware ID is account se permanently link ho jayenge.
                </div>
              )}
            </div>
          )
        })()}

        {/* Account Access & Status Control Card */}
        {isAccDisabled ? (
          <div style={{ margin: '0 16px 8px 16px', background: '#FBEEEC', border: '1px solid #ECB9B1', borderRadius: 12, padding: '12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '1.2rem' }}><Glyph k="block" /></span>
                <div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#711F16' }}>Account Deactivated</div>
                  <div style={{ fontSize: '0.64rem', color: '#8C261B' }}>Employee is blocked from clocking in & mobile actions.</div>
                </div>
              </div>
              <span style={{ background: '#F6DCD8', color: '#711F16', fontSize: '0.62rem', fontWeight: 600, padding: '2px 8px', borderRadius: 999 }}>Disabled</span>
            </div>
            <button
              type="button"
              disabled={statusUpdating}
              onClick={handleToggleStatus}
              style={{ width: '100%', padding: '8px', background: '#23683D', color: '#FFFFFF', border: 'none', borderRadius: 8, fontSize: '0.74rem', fontWeight: 500, cursor: 'pointer' }}
            >
              {statusUpdating ? 'Updating...' : '✓ Re-Enable Employee Portal Access'}
            </button>
          </div>
        ) : (
          <div style={{ margin: '0 16px 8px 16px', background: '#EDF5EF', border: '1px solid #BAD7C2', borderRadius: 12, padding: '12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '1.2rem' }}><Glyph k="dot" /></span>
                <div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 600, color: '#164428' }}>Account Active</div>
                  <div style={{ fontSize: '0.64rem', color: '#1C5532' }}>Employee has verified access to check in and apply leaves.</div>
                </div>
              </div>
              <span style={{ background: '#DCEBE0', color: '#164428', fontSize: '0.62rem', fontWeight: 600, padding: '2px 8px', borderRadius: 999 }}>Active</span>
            </div>
            <button
              type="button"
              disabled={statusUpdating}
              onClick={handleToggleStatus}
              style={{ width: '100%', padding: '8px', background: '#FBEEEC', color: '#A82F22', border: '1px solid #ECB9B1', borderRadius: 8, fontSize: '0.74rem', fontWeight: 500, cursor: 'pointer' }}
            >
              {statusUpdating ? 'Updating...' : 'Deactivate / Disable Employee Access'}
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="swl-tab-pill-row" style={{ margin: '8px 16px' }}>
          <button className={`swl-tab-pill ${tab === 'schedule' ? 'active' : ''}`} onClick={() => setTab('schedule')}>
            Schedule ({empScheduleData.effectiveWorkingDays}d)
          </button>
          <button className={`swl-tab-pill ${tab === 'attendance' ? 'active' : ''}`} onClick={() => setTab('attendance')}>
            Punches ({records.length})
          </button>
          <button className={`swl-tab-pill ${tab === 'leave' ? 'active' : ''}`} onClick={() => setTab('leave')}>
            Leaves ({leaves.length})
          </button>
        </div>

        {tab === 'schedule' && (
          <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {/* Month Filter Selector */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#FAF6EC', border: '1px solid #E6DCC8', padding: '6px 12px', borderRadius: 10 }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#3A342B' }}>
                Month:
              </span>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 500,
                  padding: '4px 8px',
                  borderRadius: 6,
                  border: '1px solid #D3C6AC',
                  background: '#FFFFFF',
                  color: '#1E1A14'
                }}
              >
                {availableMonths.map(m => (
                  <option key={m} value={m}>{formatMonthLabel(m)}</option>
                ))}
              </select>
            </div>

            {/* Quick Metrics Bar */}
            <div style={{ display: 'flex', gap: 6 }}>
              <div style={{ flex: 1, background: '#EDF5EF', border: '1px solid #BAD7C2', padding: '6px 4px', borderRadius: 8, textAlign: 'center' }}>
                <div style={{ fontSize: '0.58rem', color: '#164428', fontWeight: 500 }}>PRESENT</div>
                <div style={{ fontSize: '0.95rem', color: '#1C5532', fontWeight: 600 }}>{empScheduleData.presentCount}</div>
              </div>
              <div style={{ flex: 1, background: '#EEF2FA', border: '1px solid #C3CFEA', padding: '6px 4px', borderRadius: 8, textAlign: 'center' }}>
                <div style={{ fontSize: '0.58rem', color: '#1C347F', fontWeight: 500 }}>HOLIDAYS</div>
                <div style={{ fontSize: '0.95rem', color: '#23409A', fontWeight: 600 }}>{empScheduleData.holidayCount}</div>
              </div>
              <div style={{ flex: 1, background: '#FBEEEC', border: '1px solid #ECB9B1', padding: '6px 4px', borderRadius: 8, textAlign: 'center' }}>
                <div style={{ fontSize: '0.58rem', color: '#711F16', fontWeight: 500 }}>ABSENT</div>
                <div style={{ fontSize: '0.95rem', color: '#A82F22', fontWeight: 600 }}>{empScheduleData.absentCount}</div>
              </div>
              <div style={{ flex: 1, background: '#EEF2FA', border: '1px solid #C3CFEA', padding: '6px 4px', borderRadius: 8, textAlign: 'center' }}>
                <div style={{ fontSize: '0.58rem', color: '#172A66', fontWeight: 500 }}>WORK TARGET</div>
                <div style={{ fontSize: '0.95rem', color: '#23409A', fontWeight: 600 }}>{empScheduleData.effectiveWorkingDays}d</div>
              </div>
            </div>

            {/* Month Festivals / Holidays Box */}
            {monthHolidays.length > 0 && (
              <div style={{ background: '#EEF2FA', border: '1px solid #C3CFEA', borderRadius: 10, padding: '8px 12px' }}>
                <div style={{ fontSize: '0.68rem', fontWeight: 600, color: '#1C347F', marginBottom: 4 }}>
                  Official Festival Holidays this Month:
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  {monthHolidays.map((h, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.66rem', color: '#12214F' }}>
                      <span>{h.icon || ''} <strong>{h.name}</strong></span>
                      <span style={{ fontWeight: 500 }}>{new Date(h.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', weekday: 'short' })} • Holiday Off</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Portal Launch Info Banner for Nov 2026 */}
            {selectedMonth === '2026-11' && (
              <div style={{ background: '#EEF2FA', border: '1px solid #C3CFEA', borderRadius: 10, padding: '8px 12px', fontSize: '0.68rem', color: '#172A66', lineHeight: 1.4 }}>
                <Glyph k="info" /> <strong>Portal Launch (18 Nov):</strong> Online attendance launched on <strong>18 Nov 2026</strong>. Days before 18 Nov (1–17 Nov) are marked as <em>Pre-Portal</em> and not counted as absent.
              </div>
            )}

            {/* Day by Day Schedule Items */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {empScheduleData.schedule.map((day) => {
                const isP = day.status === 'P'
                const isH = day.status === 'H' || Boolean(day.holiday)
                const isPrePortal = day.status === 'PRE_PORTAL' || day.date < PORTAL_START_DATE
                const isNotJoined = day.status === 'NOT_JOINED'

                let cardBg = '#FFFFFF'
                let cardBorder = '#E6DCC8'
                let badgeBg = '#FBEEEC'
                let badgeColor = '#A82F22'
                let badgeBorder = '#ECB9B1'
                let badgeText = '✕ Absent'

                if (isP) {
                  badgeBg = '#EDF5EF'
                  badgeColor = '#23683D'
                  badgeBorder = '#BAD7C2'
                  badgeText = '✓ Present'
                } else if (isH) {
                  cardBg = '#EEF2FA'
                  cardBorder = '#C3CFEA'
                  badgeBg = '#DFE6F4'
                  badgeColor = '#1C347F'
                  badgeBorder = '#9DB0DC'
                  badgeText = `Holiday: ${day.holiday?.name || 'Off Day'}`
                } else if (isPrePortal) {
                  cardBg = '#FAF6EC'
                  cardBorder = '#E6DCC8'
                  badgeBg = '#F3EDDF'
                  badgeColor = '#6E6658'
                  badgeBorder = '#D3C6AC'
                  badgeText = '— Pre-Portal (Go-Live 18 Nov)'
                } else if (isNotJoined) {
                  badgeBg = '#FAF6EC'
                  badgeColor = '#6E6658'
                  badgeBorder = '#E6DCC8'
                  badgeText = '— Pre-Joining'
                }

                return (
                  <div
                    key={day.date}
                    style={{
                      background: cardBg,
                      border: `1px solid ${cardBorder}`,
                      borderRadius: 10,
                      padding: '8px 10px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.74rem', fontWeight: 500, color: '#1E1A14' }}>
                        {new Date(day.date + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                        <span style={{ marginLeft: 6, fontSize: '0.66rem', color: '#6E6658', fontWeight: 600 }}>({day.weekdayFull})</span>
                      </div>
                      <div style={{ fontSize: '0.64rem', color: '#6E6658' }}>
                        {isP && day.checkInTime ? `In: ${formatTime(day.checkInTime)}${day.checkOutTime ? ` | Out: ${formatTime(day.checkOutTime)}` : ' (Ongoing)'}` : isH ? 'Official Festival Holiday (Not Absent)' : isPrePortal ? 'Digital Portal launched on 18 Nov (Not Absent)' : isNotJoined ? 'Before Joining Date' : 'No punch recorded'}
                      </div>
                    </div>
                    <span
                      style={{
                        background: badgeBg,
                        color: badgeColor,
                        border: `1px solid ${badgeBorder}`,
                        fontSize: '0.64rem',
                        fontWeight: 600,
                        padding: '3px 8px',
                        borderRadius: 999,
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {badgeText}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {tab === 'attendance' && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '4px 16px 8px 16px' }}>
            <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#3A342B' }}>
              Attendance Records ({records.length})
            </span>
            <button
              type="button"
              onClick={() => onOpenAttendanceModal && onOpenAttendanceModal({
                mode: 'add',
                preselectedUser: {
                  uid: userDoc?.uid || employee?.uid,
                  name: name || employee?.name,
                  email: userDoc?.email || employee?.email,
                  photoURL: userDoc?.photoURL || employee?.photoURL
                }
              })}
              style={{
                border: '1px solid #23409A',
                background: '#EEF2FA',
                color: '#23409A',
                fontSize: '0.68rem',
                fontWeight: 600,
                padding: '3px 9px',
                borderRadius: 6,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 4
              }}
            >
              + Add Manual Punch
            </button>
          </div>
        )}

        {tab === 'attendance' && (
          <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 6 }}>
            {records.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 10px', color: '#9B9282', fontSize: '0.8rem' }}>
                No punch records found for this month.
              </div>
            ) : (
              records.map((r, i) => {
                const inUrl = r.checkInSelfieUrl || r.checkInPhotoUrl || r.selfieUrl
                const outUrl = r.checkOutSelfieUrl || r.checkOutPhotoUrl
                const loc = r.checkInLocation || r.location
                return (
                  <div key={r.id || i} style={{ background: '#FFFFFF', border: '1px solid #E6DCC8', borderRadius: 12, padding: '8px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <SelfiePairThumbs
                        inUrl={inUrl}
                        outUrl={outUrl}
                        onViewSelfie={onViewSelfie}
                        date={r.date}
                        name={name}
                        inLoc={r.checkInLocation}
                        outLoc={r.checkOutLocation}
                        inTime={r.checkInTime ? formatTime(r.checkInTime) : ''}
                        outTime={r.checkOutTime ? formatTime(r.checkOutTime) : ''}
                        size={32}
                      />
                      <div>
                        <div style={{ fontSize: '0.74rem', fontWeight: 500, color: '#1E1A14' }}>{r.date}</div>
                        <div style={{ fontSize: '0.66rem', color: '#6E6658' }}>
                          {r.checkInTime ? formatTime(r.checkInTime) : '-'} - {r.checkOutTime ? formatTime(r.checkOutTime) : 'Ongoing'}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                      {(() => {
                        const lateInfo = getAttendanceLateInfo(r, officeTiming)
                        return (
                          <span className={`swl-badge-pill ${lateInfo.isLate ? 'yellow' : 'green'}`}>
                            {lateInfo.isLate
                              ? (r.checkOutTime ? `Completed (Late${lateInfo.lateText ? ' +' + lateInfo.lateText : ''})` : `Late${lateInfo.lateText ? ' (+' + lateInfo.lateText : ''}`)
                              : (r.checkOutTime ? 'Completed' : 'Present')}
                          </span>
                        )
                      })()}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <LocationBtn location={loc} />
                        <button
                          type="button"
                          onClick={() => onOpenAttendanceModal && onOpenAttendanceModal({ mode: 'edit', record: r })}
                          title="Edit Attendance Record"
                          style={{
                            border: '1px solid #D3C6AC',
                            background: '#FAF6EC',
                            color: '#23409A',
                            borderRadius: 5,
                            padding: '2px 6px',
                            fontSize: '0.64rem',
                            fontWeight: 500,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 2
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = window.confirm(`Delete attendance record for ${name} on ${r.date}?`)
                            if (ok && isFirebaseConfigured && db) {
                              try {
                                await deleteDoc(doc(db, 'attendance', r.id))
                              } catch (e) {
                                alert('Delete error: ' + e.message)
                              }
                            }
                          }}
                          title="Delete Attendance Record"
                          style={{
                            border: '1px solid #ECB9B1',
                            background: '#FBEEEC',
                            color: '#A82F22',
                            borderRadius: 5,
                            padding: '2px 6px',
                            fontSize: '0.64rem',
                            fontWeight: 500,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 2
                          }}
                        >
                          <Glyph k="trash" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        )}

        {tab === 'leave' && (
          <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 6 }}>
            {leaves.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 10px', color: '#9B9282', fontSize: '0.8rem' }}>
                No leave requests found for this employee.
              </div>
            ) : (
              leaves.map((l) => (
                <div key={l.id} style={{ background: '#FFFFFF', border: '1px solid #E6DCC8', borderRadius: 10, padding: '10px 12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 500, color: '#1E1A14' }}>{l.type || 'Leave'} ({l.days || 1}d)</span>
                    <span className={`swl-badge-pill ${l.status === 'approved' ? 'green' : l.status === 'rejected' ? 'red' : 'yellow'}`}>
                      {l.status ? l.status.toUpperCase() : 'PENDING'}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.66rem', color: '#6E6658' }}>
                    {l.startDate} to {l.endDate} {l.reason ? `• ${l.reason}` : ''}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Danger Zone: Delete Employee */}
        <div style={{ margin: '14px 16px 16px 16px', background: '#F4F0FA', border: '1px dashed #B7A0DC', borderRadius: 12, padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '0.74rem', fontWeight: 600, color: '#3B2867' }}>Permanent Deletion</div>
            <div style={{ fontSize: '0.64rem', color: '#4A3282' }}>Completely wipe user account and credentials.</div>
          </div>
          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            style={{ padding: '6px 12px', background: '#A82F22', color: '#FFFFFF', border: 'none', borderRadius: 8, fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer' }}
          >
            Delete
          </button>
        </div>
      </div>

      {/* Admin Bottom Nav with 5 tabs */}
      <div className="swl-mobile-nav">
        <div className="swl-nav-item" onClick={() => onNavigate('adm_dashboard')}>
          <Icons.Dashboard active={false} />
          <span>Dashboard</span>
        </div>
        <div className="swl-nav-item active" onClick={() => onNavigate('adm_employees')}>
          <Icons.Employees active={true} />
          <span>Employees</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_approvals')}>
          <Icons.Leave active={false} />
          <span>Leave</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_reports')}>
          <Icons.Reports active={false} />
          <span>Reports</span>
        </div>
        <div className="swl-nav-item" onClick={onOpenWhatsAppReport} title="WhatsApp Report">
          <Icons.WhatsApp size={22} color="#23683D" />
          <span style={{ color: '#23683D', fontWeight: 500 }}>WhatsApp</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_profile')}>
          <Icons.Profile active={false} />
          <span>Profile</span>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(30, 26, 20, 0.7)',
            backdropFilter: 'blur(3px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={() => setShowDeleteModal(false)}
        >
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: 12,
              padding: '22px 20px',
              maxWidth: 320,
              width: '100%',
              boxShadow: '0 8px 24px rgba(30, 26, 20, 0.12)',
              textAlign: 'center'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ fontSize: '2.4rem', marginBottom: 6 }}><Glyph k="trash" /></div>
            <h3 style={{ margin: '0 0 6px 0', fontSize: '1rem', fontWeight: 600, color: '#1E1A14' }}>
              Delete Employee?
            </h3>
            <p style={{ margin: '0 0 16px 0', fontSize: '0.74rem', color: '#6E6658', lineHeight: 1.5 }}>
              Are you sure you want to permanently delete profile for <strong>{name}</strong>?
              <br />
              <span style={{ color: '#BC3B2C', fontWeight: 600 }}>This will erase this user from the directory.</span>
            </p>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                style={{
                  flex: 1,
                  padding: '9px',
                  background: '#F3EDDF',
                  color: '#544D41',
                  border: 'none',
                  borderRadius: 10,
                  fontSize: '0.76rem',
                  fontWeight: 500,
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                style={{
                  flex: 1,
                  padding: '9px',
                  background: '#BC3B2C',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: 10,
                  fontSize: '0.76rem',
                  fontWeight: 500,
                  cursor: 'pointer'
                }}
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* =========================================================================
   10. LIVE ADMIN LEAVE APPROVALS SCREEN (SCREEN 12)
   ========================================================================= */
function LiveLeaveApprovalsScreen({ onNavigate, onOpenWhatsAppReport }) {
  const { user, profile } = useAuth()
  const [tab, setTab] = useState('Pending')
  const [leaves, setLeaves] = useState([])
  const [selectedProofModal, setSelectedProofModal] = useState(null)
  const [rejectingLeave, setRejectingLeave] = useState(null)
  const [rejectionReasonInput, setRejectionReasonInput] = useState('')
  const [rejectSubmitting, setRejectSubmitting] = useState(false)

  useEffect(() => {
    const unsub = subscribeLeaves({
      onUpdate: (list) => setLeaves(list),
      onError: (err) => console.warn('Leaves admin err:', err)
    })
    return () => unsub && unsub()
  }, [])

  const pendingLeaves = leaves.filter(l => l.status === 'pending')
  const approvedLeaves = leaves.filter(l => l.status === 'approved')
  const rejectedLeaves = leaves.filter(l => l.status === 'rejected')

  const currentList = tab === 'Pending' ? pendingLeaves : (tab === 'Approved' ? approvedLeaves : rejectedLeaves)

  async function handleAction(leaveId, newStatus) {
    try {
      await reviewLeaveRequest({
        leaveId,
        status: newStatus,
        reviewedBy: user.uid,
        reviewedByName: profile?.name || 'Admin',
        adminNote: `Reviewed by ${profile?.name || 'Admin'}`
      })
    } catch (err) {
      alert('Action error: ' + err.message)
    }
  }

  async function handleDeleteLeave(leaveId, userName) {
    if (!window.confirm(`Delete this leave record permanently ${userName ? `for ${userName}` : ''}?`)) return
    try {
      setLeaves((prev) => prev.filter((l) => l.id !== leaveId))
      await deleteLeaveRequest({ leaveId })
    } catch (err) {
      alert('Could not delete leave record: ' + err.message)
    }
  }

  async function handleClearTabRecords() {
    if (currentList.length === 0) return
    if (!window.confirm(`Are you sure you want to clear all ${currentList.length} ${tab.toLowerCase()} leave records? This action cannot be undone.`)) {
      return
    }
    const idsToClear = currentList.map((l) => l.id)
    try {
      setLeaves((prev) => prev.filter((l) => !idsToClear.includes(l.id)))
      await clearLeaveRecords({ leaveIds: idsToClear })
    } catch (err) {
      alert('Could not clear records: ' + err.message)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <div className="no-scrollbar" style={{ flex: 1, overflowY: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        <div className="swl-screen-top-nav">
          <button className="swl-nav-back-btn" onClick={() => onNavigate('adm_dashboard')}>
            <Icons.BackArrow />
          </button>
          <span>Leave Approvals</span>
          <Icons.Calendar />
        </div>

        {/* Tabs */}
        <div className="swl-tab-pill-row">
          <button className={`swl-tab-pill ${tab === 'Pending' ? 'active' : ''}`} onClick={() => setTab('Pending')}>
            Pending ({pendingLeaves.length})
          </button>
          <button className={`swl-tab-pill ${tab === 'Approved' ? 'active' : ''}`} onClick={() => setTab('Approved')}>
            Approved ({approvedLeaves.length})
          </button>
          <button className={`swl-tab-pill ${tab === 'Rejected' ? 'active' : ''}`} onClick={() => setTab('Rejected')}>
            Rejected ({rejectedLeaves.length})
          </button>
        </div>

        {/* Action Header with Count & Clear Tab Records Button */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 16px 4px' }}>
          <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#6E6658' }}>
            {currentList.length} {tab} Request{currentList.length === 1 ? '' : 's'}
          </span>
          {currentList.length > 0 && (
            <button
              type="button"
              onClick={handleClearTabRecords}
              style={{
                background: '#FBEEEC',
                color: '#A82F22',
                border: '1px solid #ECB9B1',
                borderRadius: 6,
                padding: '3px 8px',
                fontSize: '0.66rem',
                fontWeight: 500,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4
              }}
              title={`Clear all ${tab.toLowerCase()} leave records`}
            >
              <span>Clear {tab}</span>
            </button>
          )}
        </div>

        {/* List */}
        <div className="swl-approvals-list" style={{ padding: '0 16px 16px' }}>
          {currentList.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '36px 10px', color: '#9B9282', fontSize: '0.8rem' }}>
              No {tab.toLowerCase()} leave requests found.
            </div>
          ) : (
            currentList.map((item) => (
              <div key={item.id} className="swl-approval-card" style={{ padding: 12, borderRadius: 12 }}>
                <div className="swl-approval-top" style={{ marginBottom: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <UserAvatar name={item.userName || item.userEmail} size={34} fontSize="0.75rem" />
                    <div>
                      <p style={{ margin: '0 0 2px 0', fontSize: '0.84rem', fontWeight: 600, color: '#1E1A14' }}>
                        {item.userName || item.userEmail?.split('@')[0] || 'Employee'}
                      </p>
                      <p style={{ margin: 0, fontSize: '0.68rem', fontWeight: 600, color: '#23409A' }}>
                        {item.leaveType ? (item.leaveType.charAt(0).toUpperCase() + item.leaveType.slice(1) + ' Leave') : 'Leave'}
                      </p>
                    </div>
                  </div>
                  <span className={`swl-badge-pill ${item.status === 'approved' ? 'green' : (item.status === 'rejected' ? 'red' : 'yellow')}`}>
                    {item.status}
                  </span>
                </div>

                {/* Target Leave Dates */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: '#FAF6EC', padding: '6px 10px', borderRadius: 8, border: '1px solid #E6DCC8', margin: '6px 0 4px' }}>
                  <span style={{ fontSize: '0.82rem' }}><Glyph k="calendar" /></span>
                  <div>
                    <span style={{ fontSize: '0.64rem', color: '#6E6658', display: 'block' }}>Leave Dates:</span>
                    <span style={{ fontSize: '0.74rem', fontWeight: 500, color: '#1E1A14' }}>
                      {formatLeaveTargetDates(item.startDate, item.endDate)}
                    </span>
                  </div>
                </div>

                {/* Request Applied Date & Time */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, margin: '4px 0 6px 2px' }}>
                  <span style={{ fontSize: '0.66rem', color: '#6E6658' }}>Requested on:</span>
                  <span style={{ fontSize: '0.68rem', fontWeight: 600, color: '#3A342B' }}>
                    {formatLeaveRequestDateTime(item.createdAt)}
                  </span>
                </div>

                {/* Reason */}
                {item.reason && (
                  <div style={{ fontSize: '0.72rem', color: '#544D41', fontStyle: 'italic', margin: '4px 0 8px 2px' }}>
                    "{item.reason}"
                  </div>
                )}

                {/* Rejection Reason display if rejected */}
                {item.status === 'rejected' && (item.rejectionReason || item.adminNote) && (
                  <div style={{
                    background: '#FBEEEC',
                    border: '1px solid #DF8E82',
                    borderRadius: 8,
                    padding: '6px 10px',
                    margin: '4px 0 8px 2px',
                    fontSize: '0.7rem',
                    color: '#711F16'
                  }}>
                    <strong style={{ color: '#8C261B' }}>Rejection Reason:</strong> {item.rejectionReason || item.adminNote}
                  </div>
                )}

                {item.proofPhotoUrl && (
                  <button
                    type="button"
                    onClick={() => setSelectedProofModal(item.proofPhotoUrl)}
                    style={{
                      border: '1px solid #6E4BAE',
                      background: '#F4F0FA',
                      color: '#4A3282',
                      padding: '3px 8px',
                      borderRadius: 6,
                      fontSize: '0.68rem',
                      cursor: 'pointer',
                      marginBottom: 8,
                      fontWeight: 500
                    }}
                  >
                    View Medical Proof Slip
                  </button>
                )}

                {/* Bottom action row with Approve / Reject and Delete */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 8, paddingTop: 6, borderTop: '1px solid #F3EDDF' }}>
                  <div>
                    {item.status === 'pending' ? (
                      <div className="swl-approval-actions" style={{ margin: 0, gap: 6 }}>
                        <button className="swl-btn-approve" onClick={() => handleAction(item.id, 'approved')}>
                          Approve
                        </button>
                        <button
                          className="swl-btn-reject"
                          onClick={() => {
                            setRejectingLeave(item)
                            setRejectionReasonInput('')
                          }}
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span style={{ fontSize: '0.64rem', color: '#6E6658' }}>
                        {item.reviewedByName ? `✓ Reviewed by ${item.reviewedByName}` : '✓ Reviewed'}
                      </span>
                    )}
                  </div>

                  {/* Quick Delete button */}
                  <button
                    type="button"
                    onClick={() => handleDeleteLeave(item.id, item.userName)}
                    style={{
                      border: '1px solid #ECB9B1',
                      background: '#FBEEEC',
                      color: '#A82F22',
                      padding: '3px 8px',
                      borderRadius: 6,
                      fontSize: '0.66rem',
                      fontWeight: 500,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3
                    }}
                    title="Permanently delete this leave record"
                  >
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Admin Bottom Nav with 5 tabs */}
      <div className="swl-mobile-nav">
        <div className="swl-nav-item" onClick={() => onNavigate('adm_dashboard')}>
          <Icons.Dashboard active={false} />
          <span>Dashboard</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_employees')}>
          <Icons.Employees active={false} />
          <span>Employees</span>
        </div>
        <div className="swl-nav-item active" onClick={() => onNavigate('adm_approvals')}>
          <Icons.Leave active={true} />
          <span>Leave</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_reports')}>
          <Icons.Reports active={false} />
          <span>Reports</span>
        </div>
        <div className="swl-nav-item" onClick={onOpenWhatsAppReport} title="WhatsApp Report">
          <Icons.WhatsApp size={22} color="#23683D" />
          <span style={{ color: '#23683D', fontWeight: 500 }}>WhatsApp</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_profile')}>
          <Icons.Profile active={false} />
          <span>Profile</span>
        </div>
      </div>

      {/* Medical Proof Zoom Modal */}
      {selectedProofModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.8)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={() => setSelectedProofModal(null)}
        >
          <div style={{ background: '#FFFFFF', padding: 12, borderRadius: 12, maxWidth: 360, width: '100%', textAlign: 'center' }}>
            <h4 style={{ margin: '0 0 10px 0', fontSize: '0.9rem' }}>Medical Proof Document</h4>
            <img src={selectedProofModal} alt="Medical Proof" style={{ maxWidth: '100%', maxHeight: '350px', borderRadius: 8, objectFit: 'contain' }} />
            <button
              style={{ marginTop: 12, padding: '6px 14px', background: '#23409A', color: '#FFFFFF', border: 'none', borderRadius: 8, cursor: 'pointer' }}
              onClick={() => setSelectedProofModal(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Leave Rejection Reason Modal */}
      {rejectingLeave && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(30, 26, 20, 0.7)',
            backdropFilter: 'blur(3px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16
          }}
          onClick={() => !rejectSubmitting && setRejectingLeave(null)}
        >
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: 12,
              padding: '20px 22px',
              maxWidth: 380,
              width: '100%',
              boxShadow: '0 8px 24px rgba(30, 26, 20, 0.12)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <span style={{ fontSize: '1.4rem' }}><Glyph k="edit" /></span>
              <div>
                <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 600, color: '#1E1A14' }}>
                  Reject Leave Request
                </h3>
                <p style={{ margin: 0, fontSize: '0.7rem', color: '#6E6658' }}>
                  Employee: <strong>{rejectingLeave.userName || rejectingLeave.userEmail}</strong>
                </p>
              </div>
            </div>

            <p style={{ margin: '8px 0 10px 0', fontSize: '0.74rem', color: '#544D41', lineHeight: 1.4 }}>
              Please state the reason for rejecting this leave request. This will be visible to the employee:
            </p>

            <textarea
              rows={3}
              required
              value={rejectionReasonInput}
              onChange={(e) => setRejectionReasonInput(e.target.value)}
              placeholder="e.g. Project deliverable deadline / Staff unavailability..."
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: 10,
                border: '1.5px solid #D3C6AC',
                fontSize: '0.8rem',
                outline: 'none',
                resize: 'none',
                boxSizing: 'border-box',
                fontFamily: 'inherit',
                color: '#1E1A14'
              }}
              autoFocus
            />

            <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
              <button
                type="button"
                disabled={rejectSubmitting}
                onClick={() => setRejectingLeave(null)}
                style={{
                  flex: 1,
                  padding: '9px',
                  background: '#F3EDDF',
                  color: '#544D41',
                  border: 'none',
                  borderRadius: 10,
                  fontSize: '0.76rem',
                  fontWeight: 500,
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={rejectSubmitting}
                onClick={async () => {
                  const reason = rejectionReasonInput.trim()
                  if (!reason) {
                    alert('Please enter a rejection reason.')
                    return
                  }
                  setRejectSubmitting(true)
                  try {
                    await reviewLeaveRequest({
                      leaveId: rejectingLeave.id,
                      status: 'rejected',
                      reviewedBy: user.uid,
                      reviewedByName: profile?.name || 'Admin',
                      adminNote: reason,
                      rejectionReason: reason
                    })
                    setRejectingLeave(null)
                  } catch (err) {
                    alert('Error rejecting leave: ' + err.message)
                  } finally {
                    setRejectSubmitting(false)
                  }
                }}
                style={{
                  flex: 2,
                  padding: '9px',
                  background: '#BC3B2C',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: 10,
                  fontSize: '0.76rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {rejectSubmitting ? 'Rejecting…' : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* =========================================================================
   11. LIVE ADMIN REPORTS & CSV EXPORT SCREEN (SCREEN 13)
   ========================================================================= */
function LiveReportsScreen({ onNavigate, onViewSelfie, onSelectEmployee, officeTiming, onOpenAttendanceModal, onOpenWhatsAppReport }) {
  const [reportTab, setReportTab] = useState('overview') // 'overview' | 'employees' | 'logs'
  const [timeframe, setTimeframe] = useState('Monthly') // 'Daily' | 'Weekly' | 'Monthly' | 'Custom' | 'Yearly'
  const [search, setSearch] = useState('')
  const [records, setRecords] = useState([])
  const [users, setUsers] = useState([])
  const [currentDate, setCurrentDate] = useState(new Date())
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 14)
    return todayDateKey(d)
  })
  const [customEnd, setCustomEnd] = useState(() => todayDateKey(new Date()))

  const curMonth = useMemo(() => {
    const y = currentDate.getFullYear()
    const m = String(currentDate.getMonth() + 1).padStart(2, '0')
    return `${y}-${m}`
  }, [currentDate])

  const monthLabel = useMemo(() => {
    return currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  }, [currentDate])

  function changeMonth(delta) {
    const d = new Date(currentDate)
    d.setMonth(d.getMonth() + delta)
    setCurrentDate(d)
  }

  // Subscribe to live users (exclude admin - admin is not a worker)
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return
    const unsub = onSnapshot(collection(db, 'users'), (snap) => {
      const allUsers = snap.docs.map(d => ({ uid: d.id, ...d.data() }))
      setUsers(allUsers.filter(u => !isUserAdmin(u)))
    })
    return () => unsub()
  }, [])

  // Subscribe to attendance records
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return
    let q
    if (timeframe === 'Custom') {
      const sM = (customStart || '').slice(0, 7)
      const eM = (customEnd || '').slice(0, 7)
      const mList = Array.from(new Set([sM, eM])).filter(Boolean)
      q = query(collection(db, 'attendance'), where('month', 'in', mList.length ? mList : [curMonth]))
    } else {
      q = query(collection(db, 'attendance'), where('month', '==', curMonth))
    }
    const unsub = onSnapshot(q, (snap) => {
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }))
      docs.sort((a, b) => {
        const dDiff = (a.date || '').localeCompare(b.date || '')
        if (dDiff !== 0) return dDiff
        const aT = a.checkInTime?.seconds || (a.checkInTime ? new Date(a.checkInTime).getTime() : 0)
        const bT = b.checkInTime?.seconds || (b.checkInTime ? new Date(b.checkInTime).getTime() : 0)
        return aT - bT
      })
      setRecords(docs)
    })
    return () => unsub()
  }, [curMonth, timeframe, customStart, customEnd])

  const workerRecords = useMemo(() => {
    const base = records.filter(r => !isUserAdmin(r))
    if (timeframe === 'Custom') {
      const s = customStart <= customEnd ? customStart : customEnd
      const e = customStart <= customEnd ? customEnd : customStart
      return base.filter(r => r.date && r.date >= s && r.date <= e)
    }
    return base
  }, [records, timeframe, customStart, customEnd])

  const presentCount = workerRecords.length
  const lateCount = useMemo(() => {
    return workerRecords.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
  }, [workerRecords, officeTiming])

  // Real working days in selected month or custom range
  const monthDaysList = useMemo(() => getMonthWorkingDays(curMonth), [curMonth])
  const workingDaysTarget = useMemo(() => {
    if (timeframe === 'Custom') {
      const s = customStart <= customEnd ? customStart : customEnd
      const e = customStart <= customEnd ? customEnd : customStart
      return Math.max(1, getDateRangeWorkingDays(s, e).length)
    }
    return Math.max(1, monthDaysList.length)
  }, [timeframe, customStart, customEnd, monthDaysList])

  const absentCount = Math.max(0, (users.length * workingDaysTarget) - presentCount)

  // Per-employee analytics (employees only)
  const employeeSummaries = useMemo(() => {
    return users.map((u, i) => {
      const uRecords = workerRecords.filter(r => r.uid === u.uid || r.email === u.email)
      const uPresent = uRecords.length
      const uLate = uRecords.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
      const uAbsent = Math.max(0, workingDaysTarget - uPresent)
      const uRate = workingDaysTarget > 0 ? Math.min(100, Math.round((uPresent / workingDaysTarget) * 100)) : 0
      
      // Compute total hours worked
      let totalMinutes = 0
      uRecords.forEach(r => {
        if (r.checkInTime && r.checkOutTime) {
          const inM = r.checkInTime.seconds ? r.checkInTime.seconds : new Date(r.checkInTime).getTime() / 1000
          const outM = r.checkOutTime.seconds ? r.checkOutTime.seconds : new Date(r.checkOutTime).getTime() / 1000
          const diff = Math.max(0, (outM - inM) / 60)
          totalMinutes += diff
        } else if (r.checkInTime) {
          totalMinutes += 480 // standard 8h
        }
      })
      const totalHours = (totalMinutes / 60).toFixed(1)

      return {
        ...u,
        name: u.name || u.email?.split('@')[0] || 'Employee',
        role: u.role || 'Staff Member',
        photoURL: u.photoURL || null,
        avatar: u.photoURL || null,
        totalPunches: uRecords.length,
        presentCount: uPresent,
        lateCount: uLate,
        absentCount: uAbsent,
        rate: uRate,
        totalHours
      }
    })
  }, [users, workerRecords, officeTiming])

  // Filtered punch logs (sorted strictly ascending by date and time)
  const filteredLogs = useMemo(() => {
    const list = records.filter(r => {
      if (!search.trim()) return true
      const s = search.toLowerCase()
      const n = (r.name || '').toLowerCase()
      const e = (r.email || '').toLowerCase()
      const d = (r.date || '').toLowerCase()
      return n.includes(s) || e.includes(s) || d.includes(s)
    })
    return list.sort((a, b) => {
      const dDiff = (a.date || '').localeCompare(b.date || '')
      if (dDiff !== 0) return dDiff
      const aT = a.checkInTime?.seconds || (a.checkInTime ? new Date(a.checkInTime).getTime() : 0)
      const bT = b.checkInTime?.seconds || (b.checkInTime ? new Date(b.checkInTime).getTime() : 0)
      return aT - bT
    })
  }, [records, search])

  function exportCSV() {
    if (records.length === 0) {
      alert('No attendance records available to export for this month.')
      return
    }
    const sorted = [...records].sort((a, b) => {
      const dDiff = (a.date || '').localeCompare(b.date || '')
      if (dDiff !== 0) return dDiff
      const aT = a.checkInTime?.seconds || (a.checkInTime ? new Date(a.checkInTime).getTime() : 0)
      const bT = b.checkInTime?.seconds || (b.checkInTime ? new Date(b.checkInTime).getTime() : 0)
      return aT - bT
    })
    const headers = ['Date', 'Employee Name', 'Email', 'Check-In Time', 'Check-Out Time', 'Duration (Hours)', 'Status', 'Late', 'GPS Coordinates', 'Selfie Photo URL']
    const rows = sorted.map(r => {
      const loc = r.checkInLocation || r.location
      const lat = loc?.latitude ?? loc?.lat ?? ''
      const lng = loc?.longitude ?? loc?.lng ?? ''
      const gpsStr = lat && lng ? `${lat},${lng}` : ''
      const selfie = r.checkInSelfieUrl || r.checkInPhotoUrl || ''
      const lateInfo = getAttendanceLateInfo(r, officeTiming)
      return [
        r.date || '',
        `"${r.name || 'Employee'}"`,
        r.email || '',
        r.checkInTime ? formatTime(r.checkInTime) : '',
        r.checkOutTime ? formatTime(r.checkOutTime) : '',
        '8.0',
        r.status || 'present',
        lateInfo.isLate ? `Yes (+${lateInfo.lateText || lateInfo.lateMinutes + 'm'})` : 'No',
        `"${gpsStr}"`,
        `"${selfie}"`
      ]
    })
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n')
    const link = document.createElement('a')
    link.setAttribute('href', encodeURI(csvContent))
    link.setAttribute('download', timeframe === 'Custom' ? `SWL_Attendance_Report_${customStart}_to_${customEnd}.csv` : `SWL_Attendance_Report_${curMonth}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <div className="no-scrollbar" style={{ flex: 1, overflowY: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        <div className="swl-screen-top-nav">
          <button className="swl-nav-back-btn" onClick={() => onNavigate('adm_dashboard')}>
            <Icons.BackArrow />
          </button>
          <span>Attendance Reports</span>
          <div style={{ width: 34 }} />
        </div>

        {/* 3 Report Subtabs */}
        <div className="swl-tab-pill-row" style={{ margin: '8px 16px 4px 16px' }}>
          <button
            className={`swl-tab-pill ${reportTab === 'overview' ? 'active' : ''}`}
            onClick={() => setReportTab('overview')}
          >
            Overview
          </button>
          <button
            className={`swl-tab-pill ${reportTab === 'employees' ? 'active' : ''}`}
            onClick={() => setReportTab('employees')}
          >
            Employees ({users.length})
          </button>
          <button
            className={`swl-tab-pill ${reportTab === 'logs' ? 'active' : ''}`}
            onClick={() => setReportTab('logs')}
          >
            Punch Logs ({records.length})
          </button>
        </div>

        {/* Timeframe pill tabs */}
        <div className="swl-tab-pill-row" style={{ margin: '4px 16px 8px 16px' }}>
          {['Daily', 'Weekly', 'Monthly', 'Custom', 'Yearly'].map(t => (
            <button
              key={t}
              className={`swl-tab-pill ${timeframe === t ? 'active' : ''}`}
              onClick={() => setTimeframe(t)}
            >
              {t === 'Custom' ? 'Range' : t}
            </button>
          ))}
        </div>

        {/* Month Selector Header / Custom Range Header */}
        {timeframe === 'Custom' ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, margin: '4px 16px 10px 16px', background: '#FFFFFF', padding: '8px 12px', borderRadius: 10, border: '1px solid #E6DCC8' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontSize: '0.62rem', color: '#6E6658', fontWeight: 500 }}>FROM</span>
              <input
                type="date"
                value={customStart}
                min="2026-08-07"
                max={customEnd || todayDateKey(new Date())}
                onChange={(e) => e.target.value && setCustomStart(e.target.value)}
                style={{ fontSize: '0.74rem', padding: '3px 6px', borderRadius: 6, border: '1px solid #D3C6AC', fontWeight: 600 }}
              />
            </div>
            <span style={{ color: '#9B9282', fontWeight: 600, marginTop: 12 }}>→</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontSize: '0.62rem', color: '#6E6658', fontWeight: 500 }}>TO</span>
              <input
                type="date"
                value={customEnd}
                min={customStart || '2026-08-07'}
                max={todayDateKey(new Date())}
                onChange={(e) => e.target.value && setCustomEnd(e.target.value)}
                style={{ fontSize: '0.74rem', padding: '3px 6px', borderRadius: 6, border: '1px solid #D3C6AC', fontWeight: 600 }}
              />
            </div>
          </div>
        ) : (
          <div className="swl-month-header" style={{ fontSize: '0.85rem', margin: '4px 16px 10px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#FFFFFF', padding: '6px 12px', borderRadius: 10, border: '1px solid #E6DCC8' }}>
            <button
              type="button"
              onClick={() => changeMonth(-1)}
              style={{ background: '#F3EDDF', border: 'none', borderRadius: 6, padding: '4px 10px', fontWeight: 600, cursor: 'pointer' }}
            >
              ‹
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontWeight: 600, color: '#1E1A14' }}>{monthLabel}</span>
              <input
                type="month"
                value={curMonth}
                min="2026-08"
                max={monthKey(new Date())}
                onChange={(e) => {
                  if (e.target.value) {
                    const [y, m] = e.target.value.split('-').map(Number)
                    setCurrentDate(new Date(y, m - 1, 1))
                  }
                }}
                style={{ fontSize: '0.74rem', padding: '2px 4px', borderRadius: 6, border: '1px solid #D3C6AC', fontWeight: 600, cursor: 'pointer' }}
              />
            </div>
            <button
              type="button"
              onClick={() => changeMonth(1)}
              disabled={curMonth >= monthKey(new Date())}
              style={{
                background: curMonth >= monthKey(new Date()) ? '#FAF6EC' : '#F3EDDF',
                border: 'none',
                borderRadius: 6,
                padding: '4px 10px',
                fontWeight: 600,
                cursor: curMonth >= monthKey(new Date()) ? 'not-allowed' : 'pointer',
                color: curMonth >= monthKey(new Date()) ? '#D3C6AC' : '#1E1A14'
              }}
            >
              ›
            </button>
          </div>
        )}

        {/* SUBTAB 1: OVERVIEW */}
        {reportTab === 'overview' && (
          <div>
            <div className="swl-reports-grid">
              <div className="swl-report-stat">
                <div style={{ fontSize: '0.62rem', color: '#6E6658' }}>Total Punches</div>
                <div style={{ fontSize: '1.05rem', fontWeight: 600 }}>{records.length}</div>
              </div>
              <div className="swl-report-stat">
                <div style={{ fontSize: '0.62rem', color: '#2F7D4B' }}>Present</div>
                <div style={{ fontSize: '1.05rem', fontWeight: 600, color: '#2F7D4B' }}>{presentCount}</div>
              </div>
              <div className="swl-report-stat">
                <div style={{ fontSize: '0.62rem', color: '#BC3B2C' }}>Absent</div>
                <div style={{ fontSize: '1.05rem', fontWeight: 600, color: '#BC3B2C' }}>{absentCount}</div>
              </div>
              <div className="swl-report-stat">
                <div style={{ fontSize: '0.62rem', color: '#6E4BAE' }}>Late</div>
                <div style={{ fontSize: '1.05rem', fontWeight: 600, color: '#6E4BAE' }}>{lateCount}</div>
              </div>
              <div className="swl-report-stat">
                <div style={{ fontSize: '0.62rem', color: '#2F7D4B' }}>Employees</div>
                <div style={{ fontSize: '1.05rem', fontWeight: 600, color: '#2F7D4B' }}>{users.length}</div>
              </div>
            </div>
          </div>
        )}

        {/* SUBTAB 2: EMPLOYEE SUMMARY BREAKDOWN */}
        {reportTab === 'employees' && (
          <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 10, paddingBottom: 16 }}>
            {employeeSummaries.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px', color: '#9B9282', fontSize: '0.78rem' }}>
                No registered employees found.
              </div>
            ) : (
              employeeSummaries.map((emp) => (
                <div
                  key={emp.uid}
                  className="swl-emp-summary-card"
                  style={{ cursor: 'pointer', transition: 'transform 0.1s ease, box-shadow 0.1s ease' }}
                  onClick={() => onSelectEmployee && onSelectEmployee(emp)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <UserAvatar name={emp.name} photoURL={emp.photoURL || emp.avatar} size={38} />
                      <div>
                        <h4 style={{ margin: '0 0 2px 0', fontSize: '0.82rem', fontWeight: 600, color: '#1E1A14' }}>{emp.name}</h4>
                        <p style={{ margin: 0, fontSize: '0.66rem', color: '#6E6658' }}>{emp.email}</p>
                      </div>
                    </div>
                    <span className="swl-badge-pill green">{emp.rate}% Rate</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, background: '#FAF6EC', padding: '6px 8px', borderRadius: 8, textAlign: 'center', fontSize: '0.65rem' }}>
                    <div>
                      <div style={{ color: '#2F7D4B', fontWeight: 600, fontSize: '0.85rem' }}>{emp.presentCount}</div>
                      <div style={{ color: '#6E6658' }}>Present</div>
                    </div>
                    <div>
                      <div style={{ color: '#6E4BAE', fontWeight: 600, fontSize: '0.85rem' }}>{emp.lateCount}</div>
                      <div style={{ color: '#6E6658' }}>Late</div>
                    </div>
                    <div>
                      <div style={{ color: '#BC3B2C', fontWeight: 600, fontSize: '0.85rem' }}>{emp.absentCount}</div>
                      <div style={{ color: '#6E6658' }}>Absent</div>
                    </div>
                    <div>
                      <div style={{ color: '#23409A', fontWeight: 600, fontSize: '0.85rem' }}>{emp.totalHours}h</div>
                      <div style={{ color: '#6E6658' }}>Hours</div>
                    </div>
                  </div>

                  <div className="swl-emp-bar-bg">
                    <div className="swl-emp-bar-fill" style={{ width: `${emp.rate}%` }} />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 2, paddingTop: 4, borderTop: '1px solid #F3EDDF' }}>
                    <span style={{ fontSize: '0.62rem', color: '#6E6658' }}>Click to view profile & records</span>
                    <span style={{ fontSize: '0.68rem', color: '#23409A', fontWeight: 600 }}>
                      View Member Profile &gt;
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* SUBTAB 3: DETAILED PUNCH LOGS */}
        {reportTab === 'logs' && (
          <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.74rem', fontWeight: 600, color: '#3A342B' }}>Punch Logs</span>
              <button
                type="button"
                onClick={() => onOpenAttendanceModal && onOpenAttendanceModal({ mode: 'add' })}
                style={{
                  border: '1px solid #23409A',
                  background: '#EEF2FA',
                  color: '#23409A',
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  padding: '3px 9px',
                  borderRadius: 6,
                  cursor: 'pointer'
                }}
              >
                + Add Attendance
              </button>
            </div>

            {/* Search Filter */}
            <div className="swl-input-box" style={{ padding: '6px 12px' }}>
              <Icons.Search />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter logs by name, email, date..."
              />
            </div>

            {filteredLogs.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px', color: '#9B9282', fontSize: '0.78rem' }}>
                No punch logs found for this period.
              </div>
            ) : (
              filteredLogs.map((r) => {
                const inUrl = r.checkInSelfieUrl || r.checkInPhotoUrl || r.selfieUrl
                const outUrl = r.checkOutSelfieUrl || r.checkOutPhotoUrl
                const loc = r.checkInLocation || r.location
                return (
                  <div key={r.id} className="swl-punch-feed-card">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <SelfiePairThumbs
                        inUrl={inUrl}
                        outUrl={outUrl}
                        onViewSelfie={onViewSelfie}
                        date={r.date}
                        name={r.name}
                        inLoc={r.checkInLocation}
                        outLoc={r.checkOutLocation}
                        inTime={r.checkInTime ? formatTime(r.checkInTime) : ''}
                        outTime={r.checkOutTime ? formatTime(r.checkOutTime) : ''}
                        size={34}
                      />
                      <div
                        style={{ cursor: 'pointer' }}
                        onClick={() => onSelectEmployee && onSelectEmployee({ uid: r.uid, name: r.name, email: r.email })}
                        title="Click to view member profile"
                      >
                        <p style={{ margin: '0 0 2px 0', fontSize: '0.78rem', fontWeight: 600, color: '#1E1A14' }}>
                          {r.name || r.email?.split('@')[0] || 'Employee'}
                        </p>
                        <p style={{ margin: 0, fontSize: '0.66rem', color: '#6E6658' }}>
                          {r.date} • In: {r.checkInTime ? formatTime(r.checkInTime) : '--'}
                          {r.checkOutTime ? ` • Out: ${formatTime(r.checkOutTime)}` : ''}
                        </p>
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                      {(() => {
                        const lateInfo = getAttendanceLateInfo(r, officeTiming)
                        return (
                          <span className={`swl-badge-pill ${lateInfo.isLate ? 'yellow' : 'green'}`}>
                            {lateInfo.isLate
                              ? (r.checkOutTime ? `Completed (Late${lateInfo.lateText ? ' +' + lateInfo.lateText : ''})` : `Late${lateInfo.lateText ? ' (+' + lateInfo.lateText + ')' : ''}`)
                              : (r.checkOutTime ? 'Completed' : 'Present')}
                          </span>
                        )
                      })()}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <LocationBtn location={loc} />
                        <button
                          type="button"
                          onClick={() => onOpenAttendanceModal && onOpenAttendanceModal({ mode: 'edit', record: r })}
                          title="Edit Attendance"
                          style={{
                            border: '1px solid #D3C6AC',
                            background: '#FAF6EC',
                            color: '#23409A',
                            borderRadius: 5,
                            padding: '2px 6px',
                            fontSize: '0.64rem',
                            fontWeight: 500,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 2
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = window.confirm(`Delete attendance record for ${r.name || 'Employee'} on ${r.date}?`)
                            if (ok && isFirebaseConfigured && db) {
                              try {
                                await deleteDoc(doc(db, 'attendance', r.id))
                              } catch (e) {
                                alert('Delete error: ' + e.message)
                              }
                            }
                          }}
                          title="Delete Record"
                          style={{
                            border: '1px solid #ECB9B1',
                            background: '#FBEEEC',
                            color: '#A82F22',
                            borderRadius: 5,
                            padding: '2px 6px',
                            fontSize: '0.64rem',
                            fontWeight: 500,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 2
                          }}
                        >
                          <Glyph k="trash" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })
            )}

            <button
              className="swl-btn-login"
              onClick={exportCSV}
              style={{ marginTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
            >
              <Icons.Download />
              <span>Export Filtered CSV</span>
            </button>
          </div>
        )}
      </div>

      {/* Admin Bottom Nav with 5 tabs */}
      <div className="swl-mobile-nav">
        <div className="swl-nav-item" onClick={() => onNavigate('adm_dashboard')}>
          <Icons.Dashboard active={false} />
          <span>Dashboard</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_employees')}>
          <Icons.Employees active={false} />
          <span>Employees</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_approvals')}>
          <Icons.Leave active={false} />
          <span>Leave</span>
        </div>
        <div className="swl-nav-item active" onClick={() => onNavigate('adm_reports')}>
          <Icons.Reports active={true} />
          <span>Reports</span>
        </div>
        <div className="swl-nav-item" onClick={onOpenWhatsAppReport} title="WhatsApp Report">
          <Icons.WhatsApp size={22} color="#23683D" />
          <span style={{ color: '#23683D', fontWeight: 500 }}>WhatsApp</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_profile')}>
          <Icons.Profile active={false} />
          <span>Profile</span>
        </div>
      </div>
    </div>
  )
}

/* =========================================================================
   14. LIVE ADMIN PROFILE SCREEN
   ========================================================================= */
function LiveAdminProfileScreen({ onNavigate, onLogout, onOpenGeofence, onOpenTiming, onViewSelfie, officeConfig, officeTiming, onOpenWhatsAppReport }) {
  const { user, profile } = useAuth()
  const [subView, setSubView] = useState(null) // null | 'personal_info' | 'contact_desk' | 'password' | 'rules'

  // Handle back navigation for admin profile subviews so app never closes
  useEffect(() => {
    if (!subView) return
    try {
      window.history.pushState({ app: 'swl', adminProfileSubview: subView }, '')
    } catch (_) {}

    const onPop = () => {
      setSubView(null)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [subView])
  
  // Profile edit state
  const [adminName, setAdminName] = useState(profile?.name || user?.displayName || 'Administrator')
  const [adminPhone, setAdminPhone] = useState(profile?.phone || '')
  const [adminDept, setAdminDept] = useState(profile?.department || 'Executive Management')
  const [saveMsg, setSaveMsg] = useState('')
  const [saving, setSaving] = useState(false)
  const [photoUploading, setPhotoUploading] = useState(false)
  const [photoMsg, setPhotoMsg] = useState('')

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrentPwd, setShowCurrentPwd] = useState(false)
  const [showNewPwd, setShowNewPwd] = useState(false)
  const [showConfirmPwd, setShowConfirmPwd] = useState(false)
  const [passMsg, setPassMsg] = useState('')
  const [passUpdating, setPassUpdating] = useState(false)
  const [resetSending, setResetSending] = useState(false)

  const name = profile?.name || user?.displayName || user?.email?.split('@')[0] || 'Administrator'
  const email = user?.email || 'admin@softwindlabs.com'
  const avatarUrl = profile?.photoURL || user?.photoURL || null

  async function handleAdminPhotoUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setPhotoUploading(true)
    setPhotoMsg('')
    try {
      const base64Url = await processImageFile(file, 350, 350, 0.82)
      if (user && db) {
        await updateDoc(doc(db, 'users', user.uid), {
          photoURL: base64Url,
          updatedAt: serverTimestamp()
        })
        if (updateProfile && user) {
          await updateProfile(user, { photoURL: base64Url }).catch(() => {})
        }
      }
      setPhotoMsg('✓ Admin photo updated successfully!')
      setTimeout(() => setPhotoMsg(''), 3000)
    } catch (err) {
      alert('Photo update failed: ' + (err.message || 'Please retry.'))
    } finally {
      setPhotoUploading(false)
      if (e.target) e.target.value = ''
    }
  }

  useEffect(() => {
    if (profile?.name) setAdminName(profile.name)
    if (profile?.phone) setAdminPhone(profile.phone)
    if (profile?.department) setAdminDept(profile.department)
  }, [profile])

  async function handleSavePersonalInfo(e) {
    e.preventDefault()
    if (!adminName.trim()) {
      setSaveMsg('Please enter a valid admin name.')
      return
    }
    setSaving(true)
    setSaveMsg('')
    try {
      if (user && db) {
        await updateDoc(doc(db, 'users', user.uid), {
          name: adminName.trim(),
          phone: adminPhone.trim(),
          department: adminDept.trim()
        })
        if (updateProfile && user) {
          await updateProfile(user, { displayName: adminName.trim() }).catch(() => {})
        }
      }
      setSaveMsg('✓ Admin profile details updated successfully!')
      setTimeout(() => {
        setSaveMsg('')
        setSubView(null)
      }, 1200)
    } catch (err) {
      setSaveMsg(err.message || 'Error updating profile.')
    } finally {
      setSaving(false)
    }
  }

  async function handlePasswordChange(e) {
    e.preventDefault()
    setPassMsg('')
    if (!currentPassword) {
      setPassMsg('Please enter your current password.')
      return
    }
    if (!newPassword || newPassword.length < 6) {
      setPassMsg('Password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPassMsg('Passwords do not match.')
      return
    }
    setPassUpdating(true)
    try {
      if (user && user.email) {
        // Re-authenticate admin to prevent auth/requires-recent-login error
        const cred = EmailAuthProvider.credential(user.email, currentPassword)
        await reauthenticateWithCredential(user, cred)
        await updatePassword(user, newPassword)
        setPassMsg('✓ Password updated successfully!')
        setTimeout(() => {
          setSubView(null)
          setPassMsg('')
          setCurrentPassword('')
          setNewPassword('')
          setConfirmPassword('')
        }, 1400)
      } else {
        throw new Error('User session not found. Please log in again.')
      }
    } catch (err) {
      console.error('Admin password change error:', err)
      let msg = err.message || 'Error updating password.'
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        msg = 'Current password is incorrect. Please check or use the reset link.'
      } else if (err.code === 'auth/requires-recent-login') {
        msg = 'Session expired. Please log out and sign back in to change password.'
      } else if (err.code === 'auth/weak-password') {
        msg = 'Password is too weak. Please use at least 6 characters.'
      }
      setPassMsg(msg)
    } finally {
      setPassUpdating(false)
    }
  }

  async function handleSendAdminResetEmail() {
    if (!user?.email) return
    setResetSending(true)
    setPassMsg('')
    try {
      await sendPasswordResetEmail(auth, user.email)
      setPassMsg(`✓ Password reset email sent to ${user.email}. Check your inbox!`)
    } catch (err) {
      setPassMsg(err.message || 'Failed to send reset link.')
    } finally {
      setResetSending(false)
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      <div className="no-scrollbar" style={{ flex: 1, overflowY: 'auto', scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
        <div className="swl-screen-top-nav">
          <button
            className="swl-nav-back-btn"
            onClick={() => {
              if (subView) setSubView(null)
              else onNavigate('adm_dashboard')
            }}
          >
            <Icons.BackArrow />
          </button>
          <span>
            {subView === 'personal_info' && 'Admin Personal Info'}
            {subView === 'contact_desk' && 'Official Admin Contact'}
            {subView === 'password' && 'Change Admin Password'}
            {subView === 'rules' && 'Workplace Rules'}
            {!subView && 'Admin Profile'}
          </span>
          <div style={{ width: 18 }} />
        </div>

        {/* SUBVIEW: PERSONAL INFORMATION */}
        {subView === 'personal_info' && (
          <div style={{ padding: '16px' }}>
            <div style={{ background: '#FFFFFF', borderRadius: 12, padding: '18px', border: '1px solid #E6DCC8', boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
                <div style={{ position: 'relative' }}>
                  <UserAvatar
                    name={name}
                    photoURL={avatarUrl}
                    size={56}
                    fontSize="1.4rem"
                    border="1px solid #D3C6AC"
                    title={avatarUrl ? "Admin Photo" : `${name}'s Initial`}
                    onClick={() =>
                      avatarUrl && onViewSelfie &&
                      onViewSelfie({
                        photoUrl: avatarUrl,
                        name: `${name} (Admin Photo)`,
                        date: 'Admin Profile',
                        location: 'HQ Management'
                      })
                    }
                  />
                  <span style={{ position: 'absolute', bottom: -2, right: -2, background: '#23409A', color: '#FFFFFF', fontSize: '0.55rem', padding: '2px 4px', borderRadius: 6, fontWeight: 500 }}>
                    Zoom
                  </span>
                </div>
                <div>
                  <h4 style={{ margin: '0 0 2px 0', fontSize: '0.95rem', fontWeight: 600, color: '#1E1A14' }}>{name}</h4>
                  <p style={{ margin: '0 0 6px 0', fontSize: '0.72rem', color: '#6E6658' }}>Workspace Administrator</p>
                  <label
                    htmlFor="admin-photo-input-subview"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '4px 10px',
                      background: '#EEF2FA',
                      border: '1px solid #C3CFEA',
                      borderRadius: 6,
                      fontSize: '0.68rem',
                      fontWeight: 500,
                      color: '#23409A',
                      cursor: 'pointer'
                    }}
                  >
                    <Glyph k="camera" /> {photoUploading ? 'Saving...' : 'Change Admin Photo'}
                    <input
                      id="admin-photo-input-subview"
                      type="file"
                      accept="image/*"
                      disabled={photoUploading}
                      style={{ display: 'none' }}
                      onChange={handleAdminPhotoUpload}
                    />
                  </label>
                </div>
              </div>

              <form onSubmit={handleSavePersonalInfo} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B' }}>Admin Full Name</label>
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #D3C6AC', fontSize: '0.8rem', marginTop: 4, outline: 'none' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B' }}>Admin Account Email (Login)</label>
                  <input
                    type="email"
                    disabled
                    value={email}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #E6DCC8', background: '#FAF6EC', fontSize: '0.8rem', marginTop: 4, color: '#6E6658', outline: 'none' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B' }}>Contact Phone</label>
                  <input
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={adminPhone}
                    onChange={(e) => setAdminPhone(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #D3C6AC', fontSize: '0.8rem', marginTop: 4, outline: 'none' }}
                  />
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B' }}>Department / Executive Role</label>
                  <input
                    type="text"
                    value={adminDept}
                    onChange={(e) => setAdminDept(e.target.value)}
                    style={{ width: '100%', padding: '8px 12px', borderRadius: 8, border: '1px solid #D3C6AC', fontSize: '0.8rem', marginTop: 4, outline: 'none' }}
                  />
                </div>

                {saveMsg && (
                  <div style={{ fontSize: '0.74rem', fontWeight: 600, color: saveMsg.startsWith('✓') ? '#2F7D4B' : '#BC3B2C' }}>
                    {saveMsg}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
                  <button
                    type="button"
                    onClick={() => setSubView(null)}
                    style={{ flex: 1, padding: '9px', background: '#F3EDDF', color: '#544D41', border: 'none', borderRadius: 8, fontSize: '0.76rem', fontWeight: 500, cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    style={{ flex: 2, padding: '9px', background: '#23409A', color: '#FFFFFF', border: 'none', borderRadius: 8, fontSize: '0.76rem', fontWeight: 500, cursor: 'pointer' }}
                  >
                    {saving ? 'Saving...' : 'Save Profile Details'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* SUBVIEW: OFFICIAL CONTACT DESK */}
        {subView === 'contact_desk' && (
          <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="swl-contact-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <span style={{ fontSize: '1.4rem' }}><Glyph k="shield" /></span>
                <div>
                  <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 600, color: '#1E1A14' }}>
                    Official Workplace Support Desk
                  </h4>
                  <p style={{ margin: 0, fontSize: '0.7rem', color: '#6E6658' }}>
                    Configured for Softwind Labs Workspace
                  </p>
                </div>
              </div>

              <div style={{ background: '#FAF6EC', padding: '12px', borderRadius: 10, border: '1px solid #E6DCC8', marginTop: 8 }}>
                <div style={{ fontSize: '0.68rem', color: '#6E6658', fontWeight: 500 }}>OFFICIAL ADMIN EMAIL</div>
                <div style={{ fontSize: '0.92rem', color: '#23409A', fontWeight: 600, marginTop: 2 }}>
                  admin@softwindlabs.com
                </div>
                <div style={{ fontSize: '0.68rem', color: '#6E6658', marginTop: 8 }}>CURRENT ACTIVE ADMIN</div>
                <div style={{ fontSize: '0.82rem', color: '#1E1A14', fontWeight: 500, marginTop: 2 }}>
                  {name} ({email})
                </div>
              </div>

              <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <p style={{ margin: 0, fontSize: '0.74rem', color: '#3A342B', lineHeight: 1.4 }}>
                  All inquiries sent by employees from their profile panel route directly to this admin address.
                </p>
                <a
                  href="mailto:admin@softwindlabs.com?subject=Softwind%20Labs%20Admin%20Desk"
                  className="swl-btn-email-action"
                  style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '9px 14px', background: '#23409A', color: '#FFFFFF', borderRadius: 8, fontSize: '0.78rem', fontWeight: 500 }}
                >
                  <Icons.Mail />
                  <span>Open Admin Mail Client</span>
                </a>
              </div>
            </div>

            <button
              onClick={() => setSubView(null)}
              style={{ padding: '8px', background: '#F3EDDF', color: '#544D41', border: 'none', borderRadius: 8, fontSize: '0.74rem', fontWeight: 500, cursor: 'pointer' }}
            >
              Back to Admin Menu
            </button>
          </div>
        )}

        {/* SUBVIEW: CHANGE PASSWORD */}
        {subView === 'password' && (
          <div style={{ padding: '16px' }}>
            <div style={{ background: '#FFFFFF', borderRadius: 12, padding: '18px', border: '1px solid #E6DCC8', boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)' }}>
              <h4 style={{ margin: '0 0 4px 0', fontSize: '0.92rem', fontWeight: 600, color: '#1E1A14' }}>
                Update Admin Password
              </h4>
              <p style={{ margin: '0 0 14px 0', fontSize: '0.72rem', color: '#6E6658' }}>
                Enter your current and new security password for {email}
              </p>

              <form onSubmit={handlePasswordChange} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {/* Current Password Field with Eye Toggle */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B' }}>Current Password</label>
                    <button
                      type="button"
                      disabled={resetSending}
                      onClick={handleSendAdminResetEmail}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#23409A',
                        fontSize: '0.68rem',
                        fontWeight: 500,
                        cursor: 'pointer',
                        padding: 0
                      }}
                    >
                      {resetSending ? 'Sending reset…' : 'Forgot password?'}
                    </button>
                  </div>
                  <div style={{ position: 'relative' }}>
                    <input
                      type={showCurrentPwd ? 'text' : 'password'}
                      name="admin_current_token"
                      autoComplete="current-password"
                      required
                      placeholder="Enter current password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      style={{ width: '100%', padding: '8px 36px 8px 12px', borderRadius: 8, border: '1px solid #D3C6AC', fontSize: '0.8rem', outline: 'none', boxSizing: 'border-box' }}
                    />
                    <button
                      type="button"
                      aria-label={showCurrentPwd ? 'Hide password' : 'Show password'}
                      onClick={() => setShowCurrentPwd(!showCurrentPwd)}
                      style={{
                        position: 'absolute',
                        right: 8,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        padding: 4,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: showCurrentPwd ? '#23409A' : '#9B9282'
                      }}
                    >
                      {showCurrentPwd ? <Icons.EyeOff /> : <Icons.Eye />}
                    </button>
                  </div>
                </div>

                {/* New Password Field with Eye Toggle */}
                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B' }}>New Password</label>
                  <div style={{ position: 'relative', marginTop: 4 }}>
                    <input
                      type={showNewPwd ? 'text' : 'password'}
                      name="admin_new_token"
                      autoComplete="new-password"
                      required
                      placeholder="Min 6 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      style={{ width: '100%', padding: '8px 36px 8px 12px', borderRadius: 8, border: '1px solid #D3C6AC', fontSize: '0.8rem', outline: 'none', boxSizing: 'border-box' }}
                    />
                    <button
                      type="button"
                      aria-label={showNewPwd ? 'Hide password' : 'Show password'}
                      onClick={() => setShowNewPwd(!showNewPwd)}
                      style={{
                        position: 'absolute',
                        right: 8,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        padding: 4,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: showNewPwd ? '#23409A' : '#9B9282'
                      }}
                    >
                      {showNewPwd ? <Icons.EyeOff /> : <Icons.Eye />}
                    </button>
                  </div>
                </div>

                {/* Confirm New Password Field with Eye Toggle */}
                <div>
                  <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B' }}>Confirm New Password</label>
                  <div style={{ position: 'relative', marginTop: 4 }}>
                    <input
                      type={showConfirmPwd ? 'text' : 'password'}
                      name="admin_confirm_token"
                      autoComplete="new-password"
                      required
                      placeholder="Repeat new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      style={{ width: '100%', padding: '8px 36px 8px 12px', borderRadius: 8, border: '1px solid #D3C6AC', fontSize: '0.8rem', outline: 'none', boxSizing: 'border-box' }}
                    />
                    <button
                      type="button"
                      aria-label={showConfirmPwd ? 'Hide password' : 'Show password'}
                      onClick={() => setShowConfirmPwd(!showConfirmPwd)}
                      style={{
                        position: 'absolute',
                        right: 8,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        padding: 4,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: showConfirmPwd ? '#23409A' : '#9B9282'
                      }}
                    >
                      {showConfirmPwd ? <Icons.EyeOff /> : <Icons.Eye />}
                    </button>
                  </div>
                </div>

                {passMsg && (
                  <div style={{ fontSize: '0.72rem', fontWeight: 600, color: passMsg.startsWith('✓') ? '#2F7D4B' : '#BC3B2C' }}>
                    {passMsg}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setSubView(null)
                      setPassMsg('')
                      setNewPassword('')
                      setConfirmPassword('')
                    }}
                    style={{ flex: 1, padding: '9px', background: '#F3EDDF', color: '#544D41', border: 'none', borderRadius: 8, fontSize: '0.76rem', fontWeight: 500, cursor: 'pointer' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={passUpdating}
                    style={{ flex: 2, padding: '9px', background: '#23409A', color: '#FFFFFF', border: 'none', borderRadius: 8, fontSize: '0.76rem', fontWeight: 500, cursor: 'pointer' }}
                  >
                    {passUpdating ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* SUBVIEW: WORKPLACE RULES */}
        {subView === 'rules' && (
          <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ background: '#FFFFFF', borderRadius: 12, padding: '16px', border: '1px solid #E6DCC8' }}>
              <h4 style={{ margin: '0 0 10px 0', fontSize: '0.9rem', fontWeight: 600, color: '#1E1A14' }}>
                Softwind Labs Workspace Policies
              </h4>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.75rem', color: '#544D41', lineHeight: 1.6 }}>
                <li><strong>Check-In Geofence:</strong> Punches must be recorded within the verified office radius.</li>
                <li><strong>Selfie Verification:</strong> Live camera capture required for both In and Out punches.</li>
                <li><strong>Late Arrival:</strong> Shifts started after {(() => {
                  try {
                    const [h, m] = (officeTiming?.startTime || '09:00').split(':').map(Number)
                    const totalM = h * 60 + m + Number(officeTiming?.graceMinutes != null ? officeTiming.graceMinutes : 30)
                    const cutoffH = Math.floor(totalM / 60) % 24
                    const cutoffM = totalM % 60
                    return formatTime24to12(`${String(cutoffH).padStart(2, '0')}:${String(cutoffM).padStart(2, '0')}`)
                  } catch {
                    return '09:30 AM'
                  }
                })()} are automatically flagged as Late (configured by Admin).</li>
                <li><strong>Team Arrival Feed:</strong> Colleague check-ins send real-time bell notifications.</li>
                <li><strong>Leave Applications:</strong> Planned leaves require admin review and approval.</li>
              </ul>
            </div>
            <button
              onClick={() => setSubView(null)}
              style={{ padding: '8px', background: '#F3EDDF', color: '#544D41', border: 'none', borderRadius: 8, fontSize: '0.74rem', fontWeight: 500, cursor: 'pointer' }}
            >
              Back to Menu
            </button>
          </div>
        )}

        {/* MAIN PROFILE OVERVIEW */}
        {!subView && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '12px 0 18px 0' }}>
            {/* ADMIN HERO CARD */}
            <div className="swl-profile-hero" style={{ padding: '18px 16px 14px 16px', margin: '0 16px', borderRadius: 12 }}>
              <div style={{ position: 'relative', display: 'inline-block' }}>
                <UserAvatar
                  name={name}
                  photoURL={avatarUrl}
                  size={78}
                  fontSize="2rem"
                  border="1px solid #D3C6AC"
                  title={avatarUrl ? "Click to view full photo" : `${name}'s Profile Initial`}
                  onClick={() => {
                    if (avatarUrl && onViewSelfie) {
                      onViewSelfie({
                        photoUrl: avatarUrl,
                        name: `${name} (Admin Photo)`,
                        date: 'Admin Profile',
                        time: 'Active Administrator',
                        location: 'Office Admin Desk'
                      })
                    }
                  }}
                />
                <label
                  htmlFor="admin-photo-input-main"
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    right: 0,
                    background: '#1E1A14',
                    color: '#FFFFFF',
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.8rem',
                    cursor: photoUploading ? 'wait' : 'pointer',
                    border: '2px solid #FFFFFF',
                    boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)'
                  }}
                  title="Upload / Change Admin Photo"
                >
                  {photoUploading ? <Glyph k="clock" /> : <Glyph k="camera" />}
                  <input
                    id="admin-photo-input-main"
                    type="file"
                    accept="image/*"
                    disabled={photoUploading}
                    style={{ display: 'none' }}
                    onChange={handleAdminPhotoUpload}
                  />
                </label>
              </div>

              <div style={{ marginTop: 6 }}>
                <label
                  htmlFor="admin-photo-input-main"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '3px 10px',
                    background: '#F3EDDF',
                    border: '1px solid #D3C6AC',
                    borderRadius: 6,
                    fontSize: '0.66rem',
                    fontWeight: 500,
                    color: '#3A342B',
                    cursor: 'pointer'
                  }}
                >
                  <Glyph k="camera" /> {photoUploading ? 'Saving Photo...' : 'Change Admin Photo'}
                </label>
              </div>

              {photoMsg && (
                <div style={{ fontSize: '0.68rem', color: '#23683D', fontWeight: 500, marginTop: 4 }}>
                  {photoMsg}
                </div>
              )}

              <h3 style={{ margin: '8px 0 2px 0', fontSize: '1.1rem', fontWeight: 600, color: '#1E1A14' }}>
                {name}
              </h3>
              <span style={{
                background: '#EEF2FA',
                color: '#23409A',
                padding: '3px 12px',
                borderRadius: 999,
                fontSize: '0.7rem',
                fontWeight: 600,
                display: 'inline-block',
                marginTop: 4
              }}>
                Workspace Administrator
              </span>
              <p style={{ margin: '4px 0 0 0', fontSize: '0.74rem', color: '#6E6658' }}>{email}</p>
            </div>

            {/* EXECUTIVE STATS STRIP */}
            <div style={{ margin: '0 16px', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              <div style={{ background: '#FFFFFF', border: '1px solid #E6DCC8', borderRadius: 12, padding: '10px 8px', textAlign: 'center', boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)' }}>
                <div style={{ fontSize: '0.62rem', fontWeight: 500, color: '#6E6658', textTransform: 'uppercase' }}>Access Level</div>
                <div style={{ fontSize: '0.76rem', fontWeight: 600, color: '#23409A', marginTop: 3 }}>
                  Super Admin
                </div>
              </div>
              <div style={{ background: '#FFFFFF', border: '1px solid #E6DCC8', borderRadius: 12, padding: '10px 8px', textAlign: 'center', boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)' }}>
                <div style={{ fontSize: '0.62rem', fontWeight: 500, color: '#6E6658', textTransform: 'uppercase' }}>Allowed Radius</div>
                <div style={{ fontSize: '0.76rem', fontWeight: 600, color: '#2F7D4B', marginTop: 3 }}>
                  {officeConfig?.radiusMeters || 100}m Strict
                </div>
              </div>
              <div style={{ background: '#FFFFFF', border: '1px solid #E6DCC8', borderRadius: 12, padding: '10px 8px', textAlign: 'center', boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)' }}>
                <div style={{ fontSize: '0.62rem', fontWeight: 500, color: '#6E6658', textTransform: 'uppercase' }}>Database</div>
                <div style={{ fontSize: '0.76rem', fontWeight: 600, color: '#2F7D4B', marginTop: 3 }}>
                  Live Realtime
                </div>
              </div>
            </div>

            {/* SECTION 1: ADMINISTRATION CONTROLS */}
            <div style={{ margin: '0 16px' }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 600, color: '#9B9282', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6, paddingLeft: 4 }}>
                Organization Controls
              </div>
              <div style={{ background: '#FFFFFF', border: '1px solid #E6DCC8', borderRadius: 12, overflow: 'hidden' }}>
                <div className="swl-menu-item" onClick={onOpenGeofence} style={{ cursor: 'pointer', padding: '12px 14px', borderBottom: '1px solid #F3EDDF' }}>
                  <div className="swl-menu-left">
                    <Icons.LocationPin />
                    <div>
                      <span style={{ fontWeight: 500, fontSize: '0.82rem', color: '#1E1A14' }}>Office Geofence Setup</span>
                      <span style={{ display: 'block', fontSize: '0.64rem', color: '#23409A', fontWeight: 600 }}>Manual Radius: {officeConfig?.radiusMeters || 100}m</span>
                    </div>
                  </div>
                  <Icons.RightChevron />
                </div>

                <div className="swl-menu-item" onClick={onOpenTiming} style={{ cursor: 'pointer', padding: '12px 14px', borderBottom: '1px solid #F3EDDF' }}>
                  <div className="swl-menu-left">
                    <div style={{ width: 22, height: 22, borderRadius: 6, background: '#E9E1F5', color: '#5B3E9E', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem' }}><Glyph k="clock" /></div>
                    <div>
                      <span style={{ fontWeight: 500, fontSize: '0.82rem', color: '#1E1A14' }}>Office Timings & Shift Hours</span>
                      <span style={{ display: 'block', fontSize: '0.64rem', color: '#5B3E9E', fontWeight: 600 }}>
                        {formatTime24to12(officeTiming?.startTime || '09:00')} – {formatTime24to12(officeTiming?.endTime || '18:00')} ({officeTiming?.graceMinutes != null ? officeTiming.graceMinutes : 30}m grace)
                      </span>
                    </div>
                  </div>
                  <Icons.RightChevron />
                </div>

                <div className="swl-menu-item" onClick={() => onNavigate('adm_employees')} style={{ cursor: 'pointer', padding: '12px 14px', borderBottom: '1px solid #F3EDDF' }}>
                  <div className="swl-menu-left">
                    <Icons.Employees active={false} />
                    <div>
                      <span style={{ fontWeight: 500, fontSize: '0.82rem', color: '#1E1A14' }}>Manage Employees</span>
                      <span style={{ display: 'block', fontSize: '0.64rem', color: '#6E6658' }}>Add, edit, disable, or delete staff</span>
                    </div>
                  </div>
                  <Icons.RightChevron />
                </div>

                <div className="swl-menu-item" onClick={() => onNavigate('adm_reports')} style={{ cursor: 'pointer', padding: '12px 14px' }}>
                  <div className="swl-menu-left">
                    <Icons.Reports active={false} />
                    <div>
                      <span style={{ fontWeight: 500, fontSize: '0.82rem', color: '#1E1A14' }}>Attendance Reports</span>
                      <span style={{ display: 'block', fontSize: '0.64rem', color: '#6E6658' }}>Audit logs, CSV export &amp; selfies</span>
                    </div>
                  </div>
                  <Icons.RightChevron />
                </div>
              </div>
            </div>

            {/* SECTION 2: SECURITY & POLICIES */}
            <div style={{ margin: '0 16px' }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 600, color: '#9B9282', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6, paddingLeft: 4 }}>
                Account &amp; Governance
              </div>
              <div style={{ background: '#FFFFFF', border: '1px solid #E6DCC8', borderRadius: 12, overflow: 'hidden' }}>
                <div className="swl-menu-item" onClick={() => setSubView('personal_info')} style={{ cursor: 'pointer', padding: '12px 14px', borderBottom: '1px solid #F3EDDF' }}>
                  <div className="swl-menu-left">
                    <Icons.Profile active={false} />
                    <div>
                      <span style={{ fontWeight: 500, fontSize: '0.82rem', color: '#1E1A14' }}>Admin Personal Info</span>
                      <span style={{ display: 'block', fontSize: '0.64rem', color: '#6E6658' }}>Executive name &amp; phone details</span>
                    </div>
                  </div>
                  <Icons.RightChevron />
                </div>

                <div className="swl-menu-item" onClick={() => setSubView('password')} style={{ cursor: 'pointer', padding: '12px 14px', borderBottom: '1px solid #F3EDDF' }}>
                  <div className="swl-menu-left">
                    <Icons.Lock />
                    <div>
                      <span style={{ fontWeight: 500, fontSize: '0.82rem', color: '#1E1A14' }}>Change Admin Password</span>
                      <span style={{ display: 'block', fontSize: '0.64rem', color: '#6E6658' }}>Update master credentials</span>
                    </div>
                  </div>
                  <Icons.RightChevron />
                </div>

                <div className="swl-menu-item" onClick={() => setSubView('rules')} style={{ cursor: 'pointer', padding: '12px 14px' }}>
                  <div className="swl-menu-left">
                    <Icons.Document />
                    <div>
                      <span style={{ fontWeight: 500, fontSize: '0.82rem', color: '#1E1A14' }}>Workplace Policies</span>
                      <span style={{ display: 'block', fontSize: '0.64rem', color: '#6E6658' }}>Geofence, late grace time &amp; rules</span>
                    </div>
                  </div>
                  <Icons.RightChevron />
                </div>
              </div>
            </div>

            {/* SECTION 3: CHANNELS & EXIT */}
            <div style={{ margin: '0 16px' }}>
              <div style={{ fontSize: '0.68rem', fontWeight: 600, color: '#9B9282', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6, paddingLeft: 4 }}>
                Communication &amp; Session
              </div>
              <div style={{ background: '#FFFFFF', border: '1px solid #E6DCC8', borderRadius: 12, overflow: 'hidden' }}>
                <div className="swl-menu-item" onClick={() => setSubView('contact_desk')} style={{ cursor: 'pointer', padding: '12px 14px', borderBottom: '1px solid #F3EDDF' }}>
                  <div className="swl-menu-left">
                    <Icons.Mail />
                    <div>
                      <span style={{ fontWeight: 500, fontSize: '0.82rem', color: '#1E1A14' }}>Official Admin Desk</span>
                      <span style={{ display: 'block', fontSize: '0.64rem', color: '#23409A', fontWeight: 600 }}>admin@softwindlabs.com</span>
                    </div>
                  </div>
                  <Icons.RightChevron />
                </div>

                <div className="swl-menu-item logout" onClick={onLogout} style={{ cursor: 'pointer', padding: '12px 14px' }}>
                  <div className="swl-menu-left">
                    <Icons.Logout />
                    <div>
                      <span style={{ fontWeight: 500, fontSize: '0.82rem', color: '#BC3B2C' }}>Admin Logout</span>
                      <span style={{ display: 'block', fontSize: '0.64rem', color: '#9B9282' }}>Sign out administrative session</span>
                    </div>
                  </div>
                  <Icons.RightChevron />
                </div>
              </div>
            </div>

            {/* ADMIN SYSTEM HEALTH FOOTER */}
            <div style={{ margin: '4px 16px 8px 16px', background: '#FAF6EC', border: '1px dashed #D3C6AC', borderRadius: 12, padding: '12px 14px', textAlign: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <span style={{ fontSize: '0.82rem' }}><Glyph k="shield" /></span>
                <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#1E1A14' }}>Softwind Labs Administration Console</span>
              </div>
              <p style={{ margin: '4px 0 8px 0', fontSize: '0.64rem', color: '#6E6658', lineHeight: 1.4 }}>
                Real-time Firebase Cloud • Strict GPS Enforced • Softwind Labs Portal v2.4
              </p>
              <AppUpdateSyncButton />
            </div>
          </div>
        )}
      </div>

      {/* Admin Bottom Nav with Profile active */}
      <div className="swl-mobile-nav">
        <div className="swl-nav-item" onClick={() => onNavigate('adm_dashboard')}>
          <Icons.Dashboard active={false} />
          <span>Dashboard</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_employees')}>
          <Icons.Employees active={false} />
          <span>Employees</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_approvals')}>
          <Icons.Leave active={false} />
          <span>Leave</span>
        </div>
        <div className="swl-nav-item" onClick={() => onNavigate('adm_reports')}>
          <Icons.Reports active={false} />
          <span>Reports</span>
        </div>
        <div className="swl-nav-item" onClick={onOpenWhatsAppReport} title="WhatsApp Report">
          <Icons.WhatsApp size={22} color="#23683D" />
          <span style={{ color: '#23683D', fontWeight: 500 }}>WhatsApp</span>
        </div>
        <div className="swl-nav-item active" onClick={() => onNavigate('adm_profile')}>
          <Icons.Profile active={true} />
          <span>Profile</span>
        </div>
      </div>
    </div>
  )
}


/* =========================================================================
   12. ADD EMPLOYEE MODAL (EMAIL & PASSWORD CREATION WITHOUT LOGGING OUT ADMIN)
   ========================================================================= */
function LiveAddEmployeeModal({ onClose }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(true)
  const [role, setRole] = useState('employee')
  const [submitting, setSubmitting] = useState(false)
  const [successInfo, setSuccessInfo] = useState(null)
  const [errMsg, setErrMsg] = useState('')

  function generatePassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#'
    let p = ''
    for (let i = 0; i < 8; i++) p += chars.charAt(Math.floor(Math.random() * chars.length))
    setPassword(p)
  }

  async function handleCreate(e) {
    e.preventDefault()
    setErrMsg('')
    setSubmitting(true)

    try {
      if (!isFirebaseConfigured || !db) {
        setSuccessInfo({ name, email, password, role })
        return
      }

      // Secondary Auth instance prevents current Admin session from being logged out
      const secondaryName = 'SecondaryAdminCreator'
      const secondaryApp =
        getApps().find((a) => a.name === secondaryName) ||
        initializeApp(firebaseConfig, secondaryName)
      const secondaryAuth = getAuth(secondaryApp)

      const cred = await createUserWithEmailAndPassword(secondaryAuth, email.trim(), password)

      await setDoc(doc(db, 'users', cred.user.uid), {
        name: name.trim(),
        email: email.trim(),
        role,
        status: 'active',
        createdAt: serverTimestamp()
      })

      await secondarySignOut(secondaryAuth)
      setSuccessInfo({ name, email, password, role })
    } catch (err) {
      console.error('Create user error:', err)
      setErrMsg(err.message || 'Could not create user.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(30, 26, 20, 0.7)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: 12,
          padding: '20px 22px',
          maxWidth: 360,
          width: '100%',
          boxShadow: '0 8px 24px rgba(30, 26, 20, 0.12)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 style={{ margin: '0 0 12px 0', fontSize: '1rem', color: '#1E1A14', fontWeight: 600 }}>
          {successInfo ? '✓ Member Created!' : 'Add New Member'}
        </h3>

        {errMsg && (
          <div style={{ background: '#F6DCD8', color: '#8C261B', padding: '6px 8px', borderRadius: 8, fontSize: '0.72rem', marginBottom: 10 }}>
            {errMsg}
          </div>
        )}

        {successInfo ? (
          <div>
            <div style={{ background: '#FAF6EC', padding: 12, borderRadius: 12, border: '1px solid #E6DCC8', fontSize: '0.75rem', lineHeight: 1.6 }}>
              <div><strong>Name:</strong> {successInfo.name}</div>
              <div><strong>Email:</strong> {successInfo.email}</div>
              <div><strong>Password:</strong> <code style={{ background: '#EEF2FA', color: '#23409A', padding: '1px 5px', borderRadius: 4 }}>{successInfo.password}</code></div>
              <div><strong>Role:</strong> {successInfo.role}</div>
            </div>
            <button
              style={{ marginTop: 14, width: '100%', padding: '9px', background: '#2F7D4B', color: '#FFFFFF', border: 'none', borderRadius: 10, fontWeight: 500, cursor: 'pointer' }}
              onClick={onClose}
            >
              Done &amp; Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleCreate}>
            <div style={{ marginBottom: 10 }}>
              <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B' }}>Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rahul Sharma"
                style={{ width: '100%', padding: '8px 10px', borderRadius: 10, border: '1px solid #E6DCC8', outline: 'none', fontSize: '0.8rem', marginTop: 3 }}
              />
            </div>

            <div style={{ marginBottom: 10 }}>
              <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B' }}>Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. rahul@company.com"
                style={{ width: '100%', padding: '8px 10px', borderRadius: 10, border: '1px solid #E6DCC8', outline: 'none', fontSize: '0.8rem', marginTop: 3 }}
              />
            </div>

            <div style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B' }}>Password</label>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{ border: 'none', background: 'transparent', color: '#6E6658', fontSize: '0.68rem', fontWeight: 500, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }}
                  >
                    {showPassword ? <Icons.EyeOff /> : <Icons.Eye />}
                    <span>{showPassword ? 'Hide' : 'Show'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={generatePassword}
                    style={{ border: 'none', background: 'transparent', color: '#23409A', fontSize: '0.68rem', fontWeight: 500, cursor: 'pointer' }}
                  >
                    Generate
                  </button>
                </div>
              </div>
              <div style={{ position: 'relative', marginTop: 3 }}>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  style={{ width: '100%', padding: '8px 36px 8px 10px', borderRadius: 10, border: '1px solid #E6DCC8', outline: 'none', fontSize: '0.8rem', boxSizing: 'border-box' }}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: 8,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    padding: 4,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: showPassword ? '#1E1A14' : '#9B9282'
                  }}
                >
                  {showPassword ? <Icons.EyeOff /> : <Icons.Eye />}
                </button>
              </div>
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B' }}>Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', borderRadius: 10, border: '1px solid #E6DCC8', outline: 'none', fontSize: '0.8rem', marginTop: 3 }}
              >
                <option value="employee">Employee</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={onClose}
                style={{ flex: 1, padding: '9px', background: '#F3EDDF', color: '#544D41', border: 'none', borderRadius: 10, fontWeight: 500, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                style={{ flex: 1, padding: '9px', background: '#23409A', color: '#FFFFFF', border: 'none', borderRadius: 10, fontWeight: 500, cursor: 'pointer' }}
              >
                {submitting ? 'Creating…' : 'Create'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

/* =========================================================================
   13. OFFICE GEOFENCE SETUP MODAL (ADMIN ONLY)
   ========================================================================= */
function LiveGeofenceModal({ officeConfig, onClose, adminName }) {
  const [latitude, setLatitude] = useState(officeConfig?.latitude ? String(officeConfig.latitude) : '')
  const [longitude, setLongitude] = useState(officeConfig?.longitude ? String(officeConfig.longitude) : '')
  const [radiusMeters, setRadiusMeters] = useState(officeConfig?.radiusMeters || 100)
  const [officeAddress, setOfficeAddress] = useState(officeConfig?.officeAddress || '')
  const [acquiring, setAcquiring] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savedSuccess, setSavedSuccess] = useState(false)

  async function handleLockGps() {
    setAcquiring(true)
    try {
      const pos = await getCurrentGpsCoordinates()
      setLatitude(pos.latitude.toFixed(6))
      setLongitude(pos.longitude.toFixed(6))
    } catch (err) {
      alert('Could not acquire GPS: ' + err.message)
    } finally {
      setAcquiring(false)
    }
  }

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    try {
      await saveOfficeNetworkConfig({
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        radiusMeters: Number(radiusMeters) || 100,
        officeAddress: officeAddress.trim(),
        updatedBy: adminName
      })
      setSavedSuccess(true)
      setTimeout(() => {
        onClose()
      }, 900)
    } catch (err) {
      alert('Error saving geofence: ' + err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(30, 26, 20, 0.7)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: 12,
          padding: '20px 22px',
          maxWidth: 360,
          width: '100%',
          boxShadow: '0 8px 24px rgba(30, 26, 20, 0.12)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 style={{ margin: '0 0 10px 0', fontSize: '1rem', color: '#1E1A14', fontWeight: 600 }}>
          Office Geofence Setup
        </h3>
        <p style={{ margin: '0 0 14px 0', fontSize: '0.72rem', color: '#6E6658' }}>
          Define the GPS coordinates and allowed distance radius for office punches.
        </p>

        <form onSubmit={handleSave}>
          <div style={{ marginBottom: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B' }}>Coordinates</label>
              <button
                type="button"
                onClick={handleLockGps}
                disabled={acquiring}
                style={{ border: 'none', background: 'transparent', color: '#23409A', fontSize: '0.68rem', fontWeight: 500, cursor: 'pointer' }}
              >
                {acquiring ? 'Locking…' : 'Use Current GPS'}
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 8, marginTop: 4 }}>
              <input
                type="text"
                required
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                placeholder="Latitude"
                style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '7px 8px', borderRadius: 8, border: '1px solid #E6DCC8', outline: 'none', fontSize: '0.75rem' }}
              />
              <input
                type="text"
                required
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                placeholder="Longitude"
                style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '7px 8px', borderRadius: 8, border: '1px solid #E6DCC8', outline: 'none', fontSize: '0.75rem' }}
              />
            </div>
          </div>

          <div style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <label style={{ fontSize: '0.74rem', fontWeight: 500, color: '#3A342B' }}>
                Allowed Geofence Radius
              </label>
              <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#23409A', background: '#EEF2FA', padding: '2px 8px', borderRadius: 999 }}>
                {radiusMeters}m Exact
              </span>
            </div>

            {/* Manual Typeable Number Box */}
            <div style={{ position: 'relative', marginTop: 4 }}>
              <input
                type="number"
                min="5"
                max="50000"
                step="1"
                required
                value={radiusMeters}
                onChange={(e) => setRadiusMeters(Math.max(1, Number(e.target.value)))}
                placeholder="Type manual radius (e.g. 75, 120, 250)"
                style={{
                  width: '100%',
                  minWidth: 0,
                  boxSizing: 'border-box',
                  padding: '8px 55px 8px 10px',
                  borderRadius: 10,
                  border: '1.5px solid #D3C6AC',
                  fontSize: '0.85rem',
                  fontWeight: 500,
                  color: '#1E1A14',
                  outline: 'none',
                  background: '#FAF6EC'
                }}
              />
              <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', fontSize: '0.72rem', fontWeight: 600, color: '#6E6658' }}>
                Meters
              </span>
            </div>

            {/* Quick preset buttons */}
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 8 }}>
              {[25, 50, 75, 100, 150, 200, 500].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setRadiusMeters(m)}
                  style={{
                    padding: '3px 8px',
                    borderRadius: 6,
                    fontSize: '0.68rem',
                    fontWeight: 500,
                    border: radiusMeters === m ? '1.5px solid #23409A' : '1px solid #E6DCC8',
                    background: radiusMeters === m ? '#EEF2FA' : '#FFFFFF',
                    color: radiusMeters === m ? '#23409A' : '#544D41',
                    cursor: 'pointer'
                  }}
                >
                  {m}m {m === 100 ? '' : ''}
                </button>
              ))}
            </div>

            {/* Synced Slider */}
            <input
              type="range"
              min="10"
              max="500"
              step="5"
              value={Math.min(500, Math.max(10, radiusMeters))}
              onChange={(e) => setRadiusMeters(Number(e.target.value))}
              style={{ width: '100%', marginTop: 8 }}
            />
            <span style={{ fontSize: '0.66rem', color: '#6E6658', display: 'block', marginTop: 3 }}>
              Employees punching outside exactly <strong>{radiusMeters}m</strong> will be strictly blocked.
            </span>
          </div>

          <div style={{ marginBottom: 14 }}>
            <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B' }}>Office Name / Premise</label>
            <input
              type="text"
              value={officeAddress}
              onChange={(e) => setOfficeAddress(e.target.value)}
              placeholder="e.g. Softwind Labs HQ"
              style={{ width: '100%', minWidth: 0, boxSizing: 'border-box', padding: '7px 10px', borderRadius: 8, border: '1px solid #E6DCC8', outline: 'none', fontSize: '0.78rem', marginTop: 4 }}
            />
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={onClose}
              style={{ flex: 1, padding: '9px', background: '#F3EDDF', color: '#544D41', border: 'none', borderRadius: 10, fontWeight: 500, cursor: 'pointer' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                flex: 1,
                padding: '9px',
                background: savedSuccess ? '#2F7D4B' : '#23409A',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: 10,
                fontWeight: 500,
                cursor: 'pointer'
              }}
            >
              {savedSuccess ? '✓ Saved!' : (saving ? 'Saving…' : 'Save Geofence')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/* =========================================================================
   17. LIVE OFFICE TIMINGS & SHIFT MODAL
   ========================================================================= */
function LiveOfficeTimingModal({ officeTiming, onClose, adminName, onSave }) {
  const [startTime, setStartTime] = useState(officeTiming?.startTime || '09:00')
  const [endTime, setEndTime] = useState(officeTiming?.endTime || '18:00')
  const [graceMinutes, setGraceMinutes] = useState(officeTiming?.graceMinutes != null ? officeTiming.graceMinutes : 30)
  const [workDays, setWorkDays] = useState(officeTiming?.workDays || 'Mon – Sat')
  const [saving, setSaving] = useState(false)
  const [savedSuccess, setSavedSuccess] = useState(false)

  // Sync state if officeTiming prop updates
  useEffect(() => {
    if (officeTiming) {
      if (officeTiming.startTime) setStartTime(officeTiming.startTime)
      if (officeTiming.endTime) setEndTime(officeTiming.endTime)
      if (officeTiming.graceMinutes != null) setGraceMinutes(officeTiming.graceMinutes)
      if (officeTiming.workDays) setWorkDays(officeTiming.workDays)
    }
  }, [officeTiming])

  // Calculate late cutoff string
  const cutoffDisplay = useMemo(() => {
    try {
      const [h, m] = startTime.split(':').map(Number)
      const totalM = h * 60 + m + Number(graceMinutes || 0)
      const cutoffH = Math.floor(totalM / 60) % 24
      const cutoffM = totalM % 60
      return formatTime24to12(`${String(cutoffH).padStart(2, '0')}:${String(cutoffM).padStart(2, '0')}`)
    } catch {
      return '09:30 AM'
    }
  }, [startTime, graceMinutes])

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const saved = await saveOfficeTimingConfig({
        startTime,
        endTime,
        graceMinutes: Number(graceMinutes) || 0,
        workDays,
        updatedBy: adminName
      })
      if (onSave) onSave(saved)
      setSavedSuccess(true)
      setTimeout(() => {
        onClose()
      }, 900)
    } catch (err) {
      alert('Error saving office timings: ' + err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(30, 26, 20, 0.7)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: 12,
          padding: '20px 22px',
          maxWidth: 360,
          width: '100%',
          boxShadow: '0 8px 24px rgba(30, 26, 20, 0.12)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: '0 0 3px 0', fontSize: '1rem', color: '#1E1A14', fontWeight: 600 }}>
              Office Timings & Shifts
            </h3>
            <p style={{ margin: 0, fontSize: '0.72rem', color: '#6E6658' }}>
              Define work shift hours and late check-in grace period.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              border: 'none',
              background: '#F3EDDF',
              color: '#6E6658',
              borderRadius: '50%',
              width: 28,
              height: 28,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 600
            }}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSave}>
          {/* Shift Start & End */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
            <div>
              <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B', display: 'block', marginBottom: 4 }}>
                Shift Start
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1.5px solid #D3C6AC',
                  fontSize: '0.82rem',
                  fontWeight: 500,
                  boxSizing: 'border-box',
                  background: '#FAF6EC'
                }}
              />
              <span style={{ fontSize: '0.64rem', color: '#23409A', fontWeight: 600, marginTop: 3, display: 'block' }}>
                {formatTime24to12(startTime)}
              </span>
            </div>

            <div>
              <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B', display: 'block', marginBottom: 4 }}>
                Shift End (Auto Punch-Out)
              </label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1.5px solid #D3C6AC',
                  fontSize: '0.82rem',
                  fontWeight: 500,
                  boxSizing: 'border-box',
                  background: '#FAF6EC'
                }}
              />
              <span style={{ fontSize: '0.64rem', color: '#2F7D4B', fontWeight: 600, marginTop: 3, display: 'block' }}>
                {formatTime24to12(endTime)} • Auto Punch-Out
              </span>
            </div>
          </div>

          {/* Grace Period */}
          <div style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B' }}>
                Grace Period
              </label>
              <span style={{ fontSize: '0.66rem', color: '#5B3E9E', fontWeight: 600 }}>
                Late After: {cutoffDisplay}
              </span>
            </div>
            <div style={{ position: 'relative' }}>
              <input
                type="number"
                min="0"
                max="180"
                required
                value={graceMinutes}
                onChange={(e) => setGraceMinutes(Math.max(0, Number(e.target.value)))}
                placeholder="e.g. 15, 30, 45"
                style={{
                  width: '100%',
                  padding: '8px 55px 8px 10px',
                  borderRadius: 8,
                  border: '1.5px solid #D3C6AC',
                  fontSize: '0.82rem',
                  fontWeight: 500,
                  boxSizing: 'border-box',
                  background: '#FAF6EC'
                }}
              />
              <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', fontSize: '0.7rem', fontWeight: 600, color: '#6E6658' }}>
                Minutes
              </span>
            </div>

            {/* Quick preset chips */}
            <div style={{ display: 'flex', gap: 5, marginTop: 6 }}>
              {[0, 15, 30, 45, 60].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setGraceMinutes(mins)}
                  style={{
                    padding: '3px 8px',
                    borderRadius: 6,
                    fontSize: '0.66rem',
                    fontWeight: 500,
                    border: Number(graceMinutes) === mins ? '1.5px solid #5B3E9E' : '1px solid #E6DCC8',
                    background: Number(graceMinutes) === mins ? '#E9E1F5' : '#FFFFFF',
                    color: Number(graceMinutes) === mins ? '#3B2867' : '#6E6658',
                    cursor: 'pointer'
                  }}
                >
                  {mins === 0 ? '0m (Strict)' : `${mins}m`}
                </button>
              ))}
            </div>

            <div style={{ background: '#E9E1F5', borderRadius: 8, padding: '6px 10px', marginTop: 8, fontSize: '0.65rem', color: '#3B2867', fontWeight: 600 }}>
              Check-ins after <strong>{cutoffDisplay}</strong> will automatically be recorded as <strong>Late</strong>.
            </div>
          </div>

          {/* Working Days */}
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B', display: 'block', marginBottom: 5 }}>
              Working Schedule Days
            </label>
            <div style={{ display: 'flex', gap: 6 }}>
              {['Mon – Sat', 'Mon – Fri', 'All 7 Days'].map((d) => (
                <button
                  type="button"
                  key={d}
                  onClick={() => setWorkDays(d)}
                  style={{
                    flex: 1,
                    padding: '7px 4px',
                    borderRadius: 8,
                    fontSize: '0.68rem',
                    fontWeight: 500,
                    cursor: 'pointer',
                    border: workDays === d ? '1.5px solid #23409A' : '1px solid #E6DCC8',
                    background: workDays === d ? '#EEF2FA' : '#FFFFFF',
                    color: workDays === d ? '#23409A' : '#6E6658'
                  }}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={onClose}
              style={{ flex: 1, padding: '9px', background: '#F3EDDF', color: '#544D41', border: 'none', borderRadius: 10, fontWeight: 500, cursor: 'pointer' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                flex: 1.4,
                padding: '9px',
                background: savedSuccess ? '#2F7D4B' : '#23409A',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: 10,
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              {savedSuccess ? '✓ Timings Saved!' : (saving ? 'Saving…' : 'Save Office Timings')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/* =========================================================================
   14B. LIVE WHATSAPP ATTENDANCE REPORT & PDF EXPORT MODAL
   ========================================================================= */
function generateAttendancePDF({ activeFilter, users, workerRecords, leaves, officeTiming, adminName, selectedMonth, customStart, customEnd }) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  })

  const now = new Date()
  const todayStr = todayDateKey(now)
  const yesterdayDate = new Date(now.getTime() - 86400000)
  const yesterdayStr = todayDateKey(yesterdayDate)
  const curMonthKey = monthKey(now)
  const activeMonthKey = selectedMonth || curMonthKey
  const totalMonthWorkingDays = Math.max(1, getMonthWorkingDays(activeMonthKey).length)

  // Softwind Brand Colors
  const primaryColor = [18, 140, 126] // #128C7E Teal
  const darkColor = [15, 23, 42]     // #0F172A
  const grayColor = [100, 116, 139]  // #64748B
  const lightBg = [248, 250, 252]    // #F8FAFC

  const pageWidth = doc.internal.pageSize.getWidth() // 210mm
  const margin = 14
  const contentWidth = pageWidth - margin * 2 // 182mm

  // 1. Top Header Banner
  doc.setFillColor(...primaryColor)
  doc.roundedRect(margin, 12, contentWidth, 22, 2.5, 2.5, 'F')

  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(15)
  doc.text('SOFTWIND LABS', margin + 6, 21)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.text('ATTENDANCE & PERFORMANCE REPORT', margin + 6, 28)

  doc.setFontSize(7.5)
  const dateFormatted = now.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
  const timeFormatted = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  doc.text(`Generated: ${dateFormatted} ${timeFormatted}`, pageWidth - margin - 6, 21, { align: 'right' })
  doc.text(`Admin: ${adminName || 'Admin'}`, pageWidth - margin - 6, 28, { align: 'right' })

  // 2. Report Subtitle
  let periodTitle = ''
  if (activeFilter === 'today') periodTitle = `DAILY ATTENDANCE • ${now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`
  else if (activeFilter === 'yesterday') periodTitle = `YESTERDAY ATTENDANCE • ${yesterdayDate.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`
  else if (activeFilter === 'weekly') periodTitle = `WEEKLY ATTENDANCE SUMMARY • LAST 7 DAYS`
  else if (activeFilter === 'custom') periodTitle = `CUSTOM DATE RANGE • ${customStart} TO ${customEnd}`
  else periodTitle = `MONTHLY PERFORMANCE SUMMARY • ${formatMonthLabel(activeMonthKey).toUpperCase()}`

  let currentY = 41
  doc.setTextColor(...darkColor)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.text(periodTitle, margin, currentY)

  // 3. Compute Employee Stats (Ranked by Attendance Percentage Descending)
  let sortedEmployees = []
  let kpiStats = { total: users.length, present: 0, rate: 0, late: 0 }

  if (activeFilter === 'today') {
    const todayRecords = workerRecords.filter(r => r.date === todayStr)
    const presentUids = new Set(todayRecords.map(r => r.uid).filter(Boolean))
    const todayLate = todayRecords.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
    kpiStats.present = todayRecords.length
    kpiStats.late = todayLate
    kpiStats.rate = users.length > 0 ? Math.round((todayRecords.length / users.length) * 100) : 0

    sortedEmployees = users.map(u => {
      const rec = todayRecords.find(r => r.uid === u.uid || r.email === u.email)
      const uMonthRecs = workerRecords.filter(r => (r.uid === u.uid || r.email === u.email) && r.month === curMonthKey)
      const rate = Math.min(100, Math.round((uMonthRecs.length / totalMonthWorkingDays) * 100))
      const isPresent = Boolean(rec)
      const lateInfo = rec ? getAttendanceLateInfo(rec, officeTiming) : { isLate: false }
      
      let hrs = '—'
      if (rec?.checkInTime && rec?.checkOutTime) {
        const inSec = rec.checkInTime.seconds || (new Date(rec.checkInTime).getTime() / 1000)
        const outSec = rec.checkOutTime.seconds || (new Date(rec.checkOutTime).getTime() / 1000)
        hrs = `${Math.max(0, (outSec - inSec) / 3600).toFixed(1)} hrs`
      } else if (rec?.checkInTime) {
        hrs = 'Active'
      }

      return {
        name: u.name || u.email?.split('@')[0] || 'Employee',
        rate,
        punches: isPresent ? (rec.checkInTime ? formatTime(rec.checkInTime) : 'Present') : 'Absent',
        totalHrs: hrs,
        uLate: lateInfo.isLate ? 1 : 0,
        isPresent
      }
    }).sort((a, b) => (b.isPresent - a.isPresent) || (b.rate - a.rate))
  } else if (activeFilter === 'yesterday') {
    const yesterdayRecords = workerRecords.filter(r => r.date === yesterdayStr)
    const yLate = yesterdayRecords.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
    kpiStats.present = yesterdayRecords.length
    kpiStats.late = yLate
    kpiStats.rate = users.length > 0 ? Math.round((yesterdayRecords.length / users.length) * 100) : 0

    sortedEmployees = users.map(u => {
      const rec = yesterdayRecords.find(r => r.uid === u.uid || r.email === u.email)
      const uMonthRecs = workerRecords.filter(r => (r.uid === u.uid || r.email === u.email) && r.month === curMonthKey)
      const rate = Math.min(100, Math.round((uMonthRecs.length / totalMonthWorkingDays) * 100))
      const isPresent = Boolean(rec)
      const lateInfo = rec ? getAttendanceLateInfo(rec, officeTiming) : { isLate: false }
      
      let hrs = '—'
      if (rec?.checkInTime && rec?.checkOutTime) {
        const inSec = rec.checkInTime.seconds || (new Date(rec.checkInTime).getTime() / 1000)
        const outSec = rec.checkOutTime.seconds || (new Date(rec.checkOutTime).getTime() / 1000)
        hrs = `${Math.max(0, (outSec - inSec) / 3600).toFixed(1)} hrs`
      }

      return {
        name: u.name || u.email?.split('@')[0] || 'Employee',
        rate,
        punches: isPresent ? (rec.checkInTime ? formatTime(rec.checkInTime) : 'Present') : 'Absent',
        totalHrs: hrs,
        uLate: lateInfo.isLate ? 1 : 0,
        isPresent
      }
    }).sort((a, b) => (b.isPresent - a.isPresent) || (b.rate - a.rate))
  } else if (activeFilter === 'weekly') {
    const last7Keys = []
    for (let i = 6; i >= 0; i--) {
      last7Keys.push(todayDateKey(new Date(now.getTime() - i * 86400000)))
    }
    const weeklyRecords = workerRecords.filter(r => last7Keys.includes(r.date))
    let workingDaysCount = 0
    for (let i = 6; i >= 0; i--) {
      if (new Date(now.getTime() - i * 86400000).getDay() !== 0) workingDaysCount++
    }
    if (workingDaysCount === 0) workingDaysCount = 6

    kpiStats.present = weeklyRecords.length
    kpiStats.late = weeklyRecords.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
    kpiStats.rate = users.length > 0 ? Math.round((weeklyRecords.length / (users.length * workingDaysCount)) * 100) : 0

    sortedEmployees = users.map(u => {
      const uRecs = weeklyRecords.filter(r => r.uid === u.uid || r.email === u.email)
      const daysPresent = uRecs.length
      const uLate = uRecs.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
      let totalMins = 0
      uRecs.forEach(r => {
        if (r.checkInTime && r.checkOutTime) {
          const inM = r.checkInTime.seconds ? r.checkInTime.seconds : new Date(r.checkInTime).getTime() / 1000
          const outM = r.checkOutTime.seconds ? r.checkOutTime.seconds : new Date(r.checkOutTime).getTime() / 1000
          totalMins += Math.max(0, (outM - inM) / 60)
        } else if (r.checkInTime) {
          totalMins += 480
        }
      })
      const totalHrs = (totalMins / 60).toFixed(1)
      const rate = Math.min(100, Math.round((daysPresent / workingDaysCount) * 100))
      return {
        name: u.name || u.email?.split('@')[0] || 'Employee',
        rate,
        daysPresent: `${daysPresent}/${workingDaysCount}`,
        totalHrs: `${totalHrs} hrs`,
        uLate,
        totalMins
      }
    }).sort((a, b) => b.rate - a.rate || b.totalMins - a.totalMins)
  } else if (activeFilter === 'custom') {
    const s = customStart <= customEnd ? customStart : customEnd
    const e = customStart <= customEnd ? customEnd : customStart
    const rangeWorkingDays = Math.max(1, getDateRangeWorkingDays(s, e).length)
    const rangeRecords = workerRecords.filter(r => r.date && r.date >= s && r.date <= e)
    kpiStats.present = rangeRecords.length
    kpiStats.late = rangeRecords.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
    kpiStats.rate = users.length > 0 ? Math.round((rangeRecords.length / (users.length * rangeWorkingDays)) * 100) : 0

    sortedEmployees = users.map(u => {
      const uRecs = rangeRecords.filter(r => r.uid === u.uid || r.email === u.email)
      const daysPresent = uRecs.length
      const uLate = uRecs.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
      let totalMins = 0
      uRecs.forEach(r => {
        if (r.checkInTime && r.checkOutTime) {
          const inM = r.checkInTime.seconds ? r.checkInTime.seconds : new Date(r.checkInTime).getTime() / 1000
          const outM = r.checkOutTime.seconds ? r.checkOutTime.seconds : new Date(r.checkOutTime).getTime() / 1000
          totalMins += Math.max(0, (outM - inM) / 60)
        } else if (r.checkInTime) {
          totalMins += 480
        }
      })
      const totalHrs = (totalMins / 60).toFixed(1)
      const rate = Math.min(100, Math.round((daysPresent / rangeWorkingDays) * 100))
      return {
        name: u.name || u.email?.split('@')[0] || 'Employee',
        rate,
        daysPresent: `${daysPresent}/${rangeWorkingDays}`,
        totalHrs: `${totalHrs} hrs`,
        uLate,
        totalMins
      }
    }).sort((a, b) => b.rate - a.rate || b.totalMins - a.totalMins)
  } else {
    // Monthly
    const monthlyRecords = workerRecords.filter(r => r.month === activeMonthKey || (r.date && r.date.startsWith(activeMonthKey)))
    const standardDays = totalMonthWorkingDays
    kpiStats.present = monthlyRecords.length
    kpiStats.late = monthlyRecords.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
    kpiStats.rate = users.length > 0 ? Math.round((monthlyRecords.length / (users.length * standardDays)) * 100) : 0

    sortedEmployees = users.map(u => {
      const uRecs = monthlyRecords.filter(r => r.uid === u.uid || r.email === u.email)
      const daysPresent = uRecs.length
      const uLate = uRecs.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
      let totalMins = 0
      uRecs.forEach(r => {
        if (r.checkInTime && r.checkOutTime) {
          const inM = r.checkInTime.seconds ? r.checkInTime.seconds : new Date(r.checkInTime).getTime() / 1000
          const outM = r.checkOutTime.seconds ? r.checkOutTime.seconds : new Date(r.checkOutTime).getTime() / 1000
          totalMins += Math.max(0, (outM - inM) / 60)
        } else if (r.checkInTime) {
          totalMins += 480
        }
      })
      const totalHrs = (totalMins / 60).toFixed(1)
      const rate = Math.min(100, Math.round((daysPresent / standardDays) * 100))
      return {
        name: u.name || u.email?.split('@')[0] || 'Employee',
        rate,
        daysPresent: `${daysPresent}/${standardDays}`,
        totalHrs: `${totalHrs} hrs`,
        uLate,
        totalMins
      }
    }).sort((a, b) => b.rate - a.rate || b.totalMins - a.totalMins)
  }

  // 4. KPI Summary Cards
  currentY += 4
  const boxWidth = (contentWidth - 9) / 4
  const boxHeight = 15
  const kpiItems = [
    { label: 'TOTAL STAFF', val: String(kpiStats.total), col: [59, 130, 246] },
    { label: activeFilter === 'today' ? 'PRESENT TODAY' : 'TOTAL PUNCHES', val: String(kpiStats.present), col: [16, 185, 129] },
    { label: 'ATTENDANCE RATE', val: `${kpiStats.rate}%`, col: [18, 140, 126] },
    { label: 'LATE ARRIVALS', val: String(kpiStats.late), col: [245, 158, 11] }
  ]

  kpiItems.forEach((k, idx) => {
    const bx = margin + idx * (boxWidth + 3)
    doc.setFillColor(...lightBg)
    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(0.3)
    doc.roundedRect(bx, currentY, boxWidth, boxHeight, 1.8, 1.8, 'FD')

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(6.5)
    doc.setTextColor(...grayColor)
    doc.text(k.label, bx + 3, currentY + 5)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10.5)
    doc.setTextColor(...k.col)
    doc.text(k.val, bx + 3, currentY + 11.5)
  })

  // 5. Attendance Performance Table Header
  currentY += boxHeight + 7
  const tableTop = currentY
  const rowHeight = 7.5

  doc.setFillColor(...primaryColor)
  doc.rect(margin, tableTop, contentWidth, 7.5, 'F')

  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)

  doc.text('#', margin + 3, tableTop + 5.2)
  doc.text('EMPLOYEE NAME', margin + 12, tableTop + 5.2)
  doc.text('ATTENDANCE %', margin + 72, tableTop + 5.2)
  doc.text(activeFilter === 'today' || activeFilter === 'yesterday' ? 'CHECK-IN' : 'DAYS WORKED', margin + 104, tableTop + 5.2)
  doc.text('HOURS', margin + 132, tableTop + 5.2)
  doc.text('LATE MARKS', margin + 154, tableTop + 5.2)
  doc.text('STATUS', margin + 172, tableTop + 5.2)

  // 6. Draw Table Rows (Sorted by Attendance Percentage Descending)
  let rowY = tableTop + 7.5
  sortedEmployees.forEach((emp, index) => {
    // Alternating background
    if (index % 2 === 0) {
      doc.setFillColor(248, 250, 252)
      doc.rect(margin, rowY, contentWidth, rowHeight, 'F')
    } else {
      doc.setFillColor(255, 255, 255)
      doc.rect(margin, rowY, contentWidth, rowHeight, 'F')
    }

    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(0.2)
    doc.line(margin, rowY + rowHeight, margin + contentWidth, rowY + rowHeight)

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.2)
    doc.setTextColor(15, 23, 42)

    // Rank #
    doc.text(String(index + 1), margin + 3, rowY + 5)

    // Name
    doc.setFont('helvetica', 'bold')
    doc.text(emp.name || 'Employee', margin + 12, rowY + 5)
    doc.setFont('helvetica', 'normal')

    // Attendance Rate % (with color coding)
    const rate = emp.rate || 0
    if (rate >= 90) doc.setTextColor(22, 163, 74)
    else if (rate >= 75) doc.setTextColor(217, 119, 6)
    else doc.setTextColor(220, 38, 38)
    doc.setFont('helvetica', 'bold')
    doc.text(`${rate}%`, margin + 72, rowY + 5)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(15, 23, 42)

    // Days / Check-in
    doc.text(emp.daysPresent || emp.punches || '—', margin + 104, rowY + 5)

    // Hours
    doc.text(emp.totalHrs || '—', margin + 132, rowY + 5)

    // Late Marks
    if (emp.uLate > 0) {
      doc.setTextColor(217, 119, 6)
      doc.text(`${emp.uLate} late`, margin + 154, rowY + 5)
    } else {
      doc.setTextColor(100, 116, 139)
      doc.text('0', margin + 154, rowY + 5)
    }
    doc.setTextColor(15, 23, 42)

    // Status
    if (rate >= 90) {
      doc.setTextColor(22, 163, 74)
      doc.text('Top', margin + 172, rowY + 5)
    } else if (rate >= 70) {
      doc.setTextColor(217, 119, 6)
      doc.text('Good', margin + 172, rowY + 5)
    } else {
      doc.setTextColor(220, 38, 38)
      doc.text('Low', margin + 172, rowY + 5)
    }

    rowY += rowHeight
  })

  // 7. Footer
  const footerY = 285
  doc.setDrawColor(226, 232, 240)
  doc.line(margin, footerY - 3, margin + contentWidth, footerY - 3)
  doc.setFontSize(6.8)
  doc.setTextColor(100, 116, 139)
  doc.text('Softwind Labs Attendance Portal • Sorted by Attendance Percentage Descending • Confidential', margin, footerY)
  doc.text('Page 1 of 1', margin + contentWidth, footerY, { align: 'right' })

  return doc
}

function LiveWhatsAppReportModal({ officeTiming, adminName, onClose }) {
  const [activeFilter, setActiveFilter] = useState('today') // 'today' | 'yesterday' | 'weekly' | 'monthly' | 'custom'
  const [selectedMonth, setSelectedMonth] = useState(() => monthKey(new Date()))
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 14)
    return todayDateKey(d)
  })
  const [customEnd, setCustomEnd] = useState(() => todayDateKey(new Date()))
  const [copied, setCopied] = useState(false)
  const [generatingPdf, setGeneratingPdf] = useState(false)
  const [users, setUsers] = useState([])
  const [records, setRecords] = useState([])
  const [leaves, setLeaves] = useState([])
  const [loading, setLoading] = useState(true)

  // 1. Fetch Users (Workers only, non-admin)
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return
    const unsub = onSnapshot(collection(db, 'users'), (snap) => {
      const all = snap.docs.map(d => ({ uid: d.id, ...d.data() }))
      setUsers(all.filter(u => !isUserAdmin(u)))
    })
    return () => unsub()
  }, [])

  // 2. Fetch Leaves
  useEffect(() => {
    const unsub = subscribeLeaves({
      onUpdate: (list) => setLeaves(list || []),
      onError: (err) => console.warn('WhatsApp modal leaves stream err:', err)
    })
    return () => unsub && unsub()
  }, [])

  // 3. Collect needed months across filters
  const neededMonths = useMemo(() => {
    const s = new Set()
    s.add(monthKey(new Date()))
    if (selectedMonth) s.add(selectedMonth)
    if (customStart) s.add(customStart.slice(0, 7))
    if (customEnd) s.add(customEnd.slice(0, 7))
    return Array.from(s).filter(Boolean)
  }, [selectedMonth, customStart, customEnd])

  // 4. Fetch Attendance records
  useEffect(() => {
    if (!isFirebaseConfigured || !db || neededMonths.length === 0) return
    setLoading(true)
    const q = query(collection(db, 'attendance'), where('month', 'in', neededMonths.slice(0, 10)))
    const unsub = onSnapshot(q, (snap) => {
      setRecords(snap.docs.map(d => ({ id: d.id, ...d.data() })))
      setLoading(false)
    }, (err) => {
      console.warn('Attendance query err in WhatsApp modal, trying single month:', err)
      const qSingle = query(collection(db, 'attendance'), where('month', '==', selectedMonth))
      onSnapshot(qSingle, (snapSingle) => {
        setRecords(snapSingle.docs.map(d => ({ id: d.id, ...d.data() })))
        setLoading(false)
      })
    })
    return () => unsub()
  }, [neededMonths, selectedMonth])

  const workerRecords = useMemo(() => records.filter(r => !isUserAdmin(r)), [records])

  // Generate WhatsApp Plain Text formatted text (Employees Ranked by Attendance % Highest to Lowest)
  const reportText = useMemo(() => {
    const now = new Date()
    const todayStr = todayDateKey(now)
    const yesterdayDate = new Date(now.getTime() - 86400000)
    const yesterdayStr = todayDateKey(yesterdayDate)
    const curMonthKey = monthKey(now)

    const genTimeStr = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
    const divider = '----------------------------------------'

    // Calculate total working days in month (Mon-Sat, excluding Sundays) - full month, no elapsed cutoff
    const monthWorkingDaysList = getMonthWorkingDays(curMonthKey)
    const totalMonthWorkingDays = Math.max(1, monthWorkingDaysList.length)

    if (activeFilter === 'today') {
      const dayFormatted = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })
      const todayRecords = workerRecords.filter(r => r.date === todayStr)
      const presentUids = new Set(todayRecords.map(r => r.uid).filter(Boolean))
      const presentEmails = new Set(todayRecords.map(r => r.email).filter(Boolean))

      // Check approved leaves for today
      const todayApprovedLeaves = (leaves || []).filter(l => 
        l.status === 'approved' && l.startDate <= todayStr && l.endDate >= todayStr
      )
      const leaveUids = new Set(todayApprovedLeaves.map(l => l.uid).filter(Boolean))

      // Absent employees
      const absentUsers = users.filter(u => !presentUids.has(u.uid) && !presentEmails.has(u.email) && !leaveUids.has(u.uid))

      // Calculate each present employee's monthly rate and sort by attendance percentage descending
      const presentStats = todayRecords.map(r => {
        const u = users.find(x => x.uid === r.uid || x.email === r.email)
        const name = r.name || u?.name || r.email?.split('@')[0] || 'Employee'
        const inTime = r.checkInTime ? formatTime(r.checkInTime) : '—'
        const outTime = r.checkOutTime ? formatTime(r.checkOutTime) : null
        const lateInfo = getAttendanceLateInfo(r, officeTiming)

        // Real attendance percentage based on elapsed working days
        const uMonthRecs = workerRecords.filter(x => (x.uid === r.uid || x.email === r.email) && x.month === curMonthKey)
        const rate = Math.min(100, Math.round((uMonthRecs.length / totalMonthWorkingDays) * 100))

        let timingStr = `In: ${inTime}`
        if (outTime) timingStr += ` | Out: ${outTime}`
        else timingStr += ` (Active Shift)`

        let lateTag = ''
        if (lateInfo.isLate) {
          lateTag = ` [Late +${lateInfo.lateText || (lateInfo.lateMinutes + 'm')}]`
        }

        return { name, rate, timingStr, lateTag }
      }).sort((a, b) => b.rate - a.rate)

      const presentLines = presentStats.map((p, idx) => {
        return `${idx + 1}. ${p.name} — ${p.rate}% att. (${p.timingStr})${p.lateTag}`
      })

      const leaveLines = todayApprovedLeaves.map((l) => {
        const u = users.find(x => x.uid === l.uid)
        const name = l.employeeName || u?.name || 'Employee'
        const typeStr = (l.type || 'Leave').toUpperCase()
        return `• ${name} (${typeStr} - Approved)`
      })

      const absentLines = absentUsers.map(u => `• ${u.name || u.email?.split('@')[0] || 'Employee'}`)

      const totalEmp = users.length
      const presentCount = todayRecords.length
      const lateCount = todayRecords.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
      const leaveCount = todayApprovedLeaves.length
      const absentCount = absentUsers.length
      const pct = totalEmp > 0 ? Math.round((presentCount / totalEmp) * 100) : 0

      let text = `SOFTWIND LABS - DAILY ATTENDANCE REPORT\n`
      text += `Date: ${dayFormatted}\n`
      text += `Generated: ${genTimeStr} by ${adminName}\n`
      text += `${divider}\n`
      text += `SUMMARY OVERVIEW:\n`
      text += `• Total Employees: ${totalEmp}\n`
      text += `• Present Today: ${presentCount} (${pct}%)\n`
      text += `• Late Arrivals: ${lateCount}\n`
      text += `• On Approved Leave: ${leaveCount}\n`
      text += `• Absent / Pending: ${absentCount}\n`
      text += `${divider}\n`

      text += `PRESENT EMPLOYEES (HIGHEST TO LOWEST ATTENDANCE %):\n`
      if (presentLines.length > 0) {
        text += presentLines.join('\n') + '\n'
      } else {
        text += `No punches recorded yet today.\n`
      }

      if (leaveLines.length > 0) {
        text += `\nON APPROVED LEAVE (${leaveCount}):\n`
        text += leaveLines.join('\n') + '\n'
      }

      if (absentLines.length > 0) {
        text += `\nABSENT / NOT PUNCHED (${absentCount}):\n`
        text += absentLines.join('\n') + '\n'
      }

      text += `${divider}\n`
      text += `Generated via Softwind Attendance Portal`
      return text
    }

    if (activeFilter === 'yesterday') {
      const dayFormatted = yesterdayDate.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })
      const yesterdayRecords = workerRecords.filter(r => r.date === yesterdayStr)
      const presentUids = new Set(yesterdayRecords.map(r => r.uid).filter(Boolean))
      const presentEmails = new Set(yesterdayRecords.map(r => r.email).filter(Boolean))

      const yApprovedLeaves = (leaves || []).filter(l => 
        l.status === 'approved' && l.startDate <= yesterdayStr && l.endDate >= yesterdayStr
      )
      const leaveUids = new Set(yApprovedLeaves.map(l => l.uid).filter(Boolean))
      const absentUsers = users.filter(u => !presentUids.has(u.uid) && !presentEmails.has(u.email) && !leaveUids.has(u.uid))

      const presentStats = yesterdayRecords.map(r => {
        const u = users.find(x => x.uid === r.uid || x.email === r.email)
        const name = r.name || u?.name || r.email?.split('@')[0] || 'Employee'
        const inTime = r.checkInTime ? formatTime(r.checkInTime) : '—'
        const outTime = r.checkOutTime ? formatTime(r.checkOutTime) : '—'
        
        let hrsStr = ''
        if (r.checkInTime && r.checkOutTime) {
          const inSec = r.checkInTime.seconds || (new Date(r.checkInTime).getTime() / 1000)
          const outSec = r.checkOutTime.seconds || (new Date(r.checkOutTime).getTime() / 1000)
          hrsStr = ` (${Math.max(0, (outSec - inSec) / 3600).toFixed(1)} hrs)`
        }

        const lateInfo = getAttendanceLateInfo(r, officeTiming)
        let lateTag = ''
        if (lateInfo.isLate) {
          lateTag = ` [Late +${lateInfo.lateText || (lateInfo.lateMinutes + 'm')}]`
        }

        const uMonthRecs = workerRecords.filter(x => (x.uid === r.uid || x.email === r.email) && x.month === curMonthKey)
        const rate = Math.min(100, Math.round((uMonthRecs.length / totalMonthWorkingDays) * 100))

        return { name, rate, inTime, outTime, hrsStr, lateTag }
      }).sort((a, b) => b.rate - a.rate)

      const presentLines = presentStats.map((p, idx) => {
        return `${idx + 1}. ${p.name} — ${p.rate}% att. (In: ${p.inTime} | Out: ${p.outTime}${p.hrsStr})${p.lateTag}`
      })

      const absentLines = absentUsers.map(u => `• ${u.name || u.email?.split('@')[0] || 'Employee'}`)
      const leaveLines = yApprovedLeaves.map(l => {
        const u = users.find(x => x.uid === l.uid)
        return `• ${l.employeeName || u?.name || 'Employee'} (${(l.type || 'Leave').toUpperCase()})`
      })

      const totalEmp = users.length
      const presentCount = yesterdayRecords.length
      const lateCount = yesterdayRecords.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
      const pct = totalEmp > 0 ? Math.round((presentCount / totalEmp) * 100) : 0

      let text = `SOFTWIND LABS - YESTERDAY ATTENDANCE REPORT\n`
      text += `Date: ${dayFormatted}\n`
      text += `Generated: ${genTimeStr} by ${adminName}\n`
      text += `${divider}\n`
      text += `SUMMARY OVERVIEW:\n`
      text += `• Total Employees: ${totalEmp}\n`
      text += `• Present: ${presentCount} (${pct}%)\n`
      text += `• Late Arrivals: ${lateCount}\n`
      text += `• On Leave: ${leaveLines.length}\n`
      text += `• Absent: ${absentLines.length}\n`
      text += `${divider}\n`

      text += `ATTENDANCE LOGS (RANKED BY ATTENDANCE %):\n`
      if (presentLines.length > 0) {
        text += presentLines.join('\n') + '\n'
      } else {
        text += `No punches recorded for yesterday.\n`
      }

      if (leaveLines.length > 0) {
        text += `\nON LEAVE (${leaveLines.length}):\n`
        text += leaveLines.join('\n') + '\n'
      }

      if (absentLines.length > 0) {
        text += `\nABSENT (${absentLines.length}):\n`
        text += absentLines.join('\n') + '\n'
      }

      text += `${divider}\n`
      text += `Generated via Softwind Attendance Portal`
      return text
    }

    if (activeFilter === 'weekly') {
      const last7Keys = []
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 86400000)
        last7Keys.push(todayDateKey(d))
      }
      const startDayStr = new Date(now.getTime() - 6 * 86400000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
      const endDayStr = now.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

      const weeklyRecords = workerRecords.filter(r => last7Keys.includes(r.date))
      const totalPunches = weeklyRecords.length
      const totalLate = weeklyRecords.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length

      let workingDaysCount = 0
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now.getTime() - i * 86400000)
        const dStr = todayDateKey(d)
        if (d.getDay() !== 0 && !getHoliday(dStr)) workingDaysCount++
      }
      if (workingDaysCount === 0) workingDaysCount = 6

      // SORT EMPLOYEES BY WEEKLY ATTENDANCE PERCENTAGE DESCENDING (HIGHEST TO LOWEST)
      const empStats = users.map(u => {
        const uRecs = weeklyRecords.filter(r => r.uid === u.uid || r.email === u.email)
        const daysPresent = uRecs.length
        const uLate = uRecs.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
        
        let totalMins = 0
        uRecs.forEach(r => {
          if (r.checkInTime && r.checkOutTime) {
            const inM = r.checkInTime.seconds ? r.checkInTime.seconds : new Date(r.checkInTime).getTime() / 1000
            const outM = r.checkOutTime.seconds ? r.checkOutTime.seconds : new Date(r.checkOutTime).getTime() / 1000
            totalMins += Math.max(0, (outM - inM) / 60)
          } else if (r.checkInTime) {
            totalMins += 480
          }
        })
        const totalHrs = (totalMins / 60).toFixed(1)
        const pct = Math.min(100, Math.round((daysPresent / workingDaysCount) * 100))
        const name = u.name || u.email?.split('@')[0] || 'Employee'

        return { name, daysPresent, uLate, totalHrs, totalMins, pct }
      }).sort((a, b) => b.pct - a.pct || b.daysPresent - a.daysPresent || b.totalMins - a.totalMins)

      const empBreakdown = empStats.map((e, idx) => {
        return `${idx + 1}. ${e.name} — ${e.pct}% (${e.daysPresent}/${workingDaysCount} days) | ${e.totalHrs} hrs${e.uLate > 0 ? ` | ${e.uLate} late` : ''}`
      })

      const avgPct = users.length > 0
        ? Math.round((totalPunches / (users.length * workingDaysCount)) * 100)
        : 0

      let text = `SOFTWIND LABS - WEEKLY ATTENDANCE REPORT\n`
      text += `Period: ${startDayStr} – ${endDayStr} (Last 7 Days)\n`
      text += `Generated: ${genTimeStr} by ${adminName}\n`
      text += `${divider}\n`
      text += `WEEKLY OVERVIEW:\n`
      text += `• Total Team Members: ${users.length}\n`
      text += `• Total Punches: ${totalPunches}\n`
      text += `• Working Days in Period: ${workingDaysCount} days (Sundays & Festivals off)\n`
      text += `• Team Avg Attendance: ${avgPct}%\n`
      text += `• Late Arrivals: ${totalLate}\n`
      text += `${divider}\n`
      text += `EMPLOYEE RANKING (HIGHEST TO LOWEST ATTENDANCE):\n`
      text += empBreakdown.join('\n') + '\n'
      text += `${divider}\n`
      text += `Generated via Softwind Attendance Portal`
      return text
    }

    if (activeFilter === 'monthly') {
      const monthDisplay = formatMonthLabel(selectedMonth)
      const isCur = selectedMonth === curMonthKey
      const monthWorkingDaysList = getMonthWorkingDays(selectedMonth)
      const workingDaysCount = Math.max(1, monthWorkingDaysList.length)
      const monthlyRecords = workerRecords.filter(r => r.month === selectedMonth || (r.date && r.date.startsWith(selectedMonth)))
      const totalPunches = monthlyRecords.length
      const totalLate = monthlyRecords.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length

      // SORT EMPLOYEES BY MONTHLY ATTENDANCE PERCENTAGE DESCENDING (HIGHEST TO LOWEST)
      const empStats = users.map(u => {
        const uRecs = monthlyRecords.filter(r => r.uid === u.uid || r.email === u.email)
        const daysPresent = uRecs.length
        const uLate = uRecs.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length

        let totalMins = 0
        uRecs.forEach(r => {
          if (r.checkInTime && r.checkOutTime) {
            const inM = r.checkInTime.seconds ? r.checkInTime.seconds : new Date(r.checkInTime).getTime() / 1000
            const outM = r.checkOutTime.seconds ? r.checkOutTime.seconds : new Date(r.checkOutTime).getTime() / 1000
            totalMins += Math.max(0, (outM - inM) / 60)
          } else if (r.checkInTime) {
            totalMins += 480
          }
        })
        const totalHrs = (totalMins / 60).toFixed(1)
        const rate = Math.min(100, Math.round((daysPresent / workingDaysCount) * 100))
        const name = u.name || u.email?.split('@')[0] || 'Employee'

        return { name, daysPresent, uLate, totalHrs, totalMins, rate }
      }).sort((a, b) => b.rate - a.rate || b.daysPresent - a.daysPresent || b.totalMins - a.totalMins)

      const empBreakdown = empStats.map((e, idx) => {
        return `${idx + 1}. ${e.name} — ${e.rate}% (${e.daysPresent}/${workingDaysCount} days) | ${e.totalHrs} hrs | ${e.uLate} late`
      })

      const teamAvgRate = users.length > 0
        ? Math.round((totalPunches / (users.length * workingDaysCount)) * 100)
        : 0

      const monthHolidays = getHolidaysInMonth(selectedMonth)
      const isNov2026 = selectedMonth === '2026-11'

      let text = `SOFTWIND LABS - MONTHLY ATTENDANCE REPORT\n`
      text += `Month: ${monthDisplay}\n`
      text += `Generated: ${genTimeStr} by ${adminName}\n`
      text += `${divider}\n`
      text += `TEAM SUMMARY:\n`
      text += `• Total Employees: ${users.length}\n`
      text += `• Total Working Days in Month: ${workingDaysCount} days (${isNov2026 ? 'Active from 18 Nov portal launch' : 'Mon–Sat, Sundays & Festivals off'})\n`
      if (isNov2026) {
        text += `• Portal Launch: 18 Nov 2026 (1–17 Nov was manual register, not absent)\n`
      }
      if (monthHolidays && monthHolidays.length > 0) {
        const hListStr = monthHolidays.map(h => `${h.name} (${h.date.slice(8, 10)} ${monthDisplay.slice(0, 3)})`).join(', ')
        text += `• Official Festivals / Holidays: ${hListStr}\n`
      }
      text += `• Total Punches: ${totalPunches}\n`
      text += `• Team Avg Attendance: ${teamAvgRate}%\n`
      text += `• Total Late Arrivals: ${totalLate}\n`
      text += `${divider}\n`
      text += `EMPLOYEE RANKING (HIGHEST TO LOWEST ATTENDANCE):\n`
      text += empBreakdown.join('\n') + '\n'
      text += `${divider}\n`
      text += `Generated via Softwind Attendance Portal`
      return text
    }

    if (activeFilter === 'custom') {
      const sDate = customStart <= customEnd ? customStart : customEnd
      const eDate = customStart <= customEnd ? customEnd : customStart
      const rangeWorkingDaysList = getDateRangeWorkingDays(sDate, eDate)
      const workingDaysCount = Math.max(1, rangeWorkingDaysList.length)

      const rangeRecords = workerRecords.filter(r => r.date && r.date >= sDate && r.date <= eDate)
      const totalPunches = rangeRecords.length
      const totalLate = rangeRecords.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length

      const empStats = users.map(u => {
        const uRecs = rangeRecords.filter(r => r.uid === u.uid || r.email === u.email)
        const daysPresent = uRecs.length
        const uLate = uRecs.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length

        let totalMins = 0
        uRecs.forEach(r => {
          if (r.checkInTime && r.checkOutTime) {
            const inM = r.checkInTime.seconds ? r.checkInTime.seconds : new Date(r.checkInTime).getTime() / 1000
            const outM = r.checkOutTime.seconds ? r.checkOutTime.seconds : new Date(r.checkOutTime).getTime() / 1000
            totalMins += Math.max(0, (outM - inM) / 60)
          } else if (r.checkInTime) {
            totalMins += 480
          }
        })
        const totalHrs = (totalMins / 60).toFixed(1)
        const rate = Math.min(100, Math.round((daysPresent / workingDaysCount) * 100))
        const name = u.name || u.email?.split('@')[0] || 'Employee'

        return { name, daysPresent, uLate, totalHrs, totalMins, rate }
      }).sort((a, b) => b.rate - a.rate || b.daysPresent - a.daysPresent || b.totalMins - a.totalMins)

      const empBreakdown = empStats.map((e, idx) => {
        return `${idx + 1}. ${e.name} — ${e.rate}% (${e.daysPresent}/${workingDaysCount} days) | ${e.totalHrs} hrs | ${e.uLate} late`
      })

      const teamAvgRate = users.length > 0
        ? Math.round((totalPunches / (users.length * workingDaysCount)) * 100)
        : 0

      const [sy, sm, sd] = sDate.split('-')
      const [ey, em, ed] = eDate.split('-')
      const sFormatted = new Date(Number(sy), Number(sm) - 1, Number(sd)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      const eFormatted = new Date(Number(ey), Number(em) - 1, Number(ed)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

      let text = `SOFTWIND LABS - CUSTOM RANGE ATTENDANCE REPORT\n`
      text += `Period: ${sFormatted} to ${eFormatted} (${workingDaysCount} Working Days)\n`
      text += `Generated: ${genTimeStr} by ${adminName}\n`
      text += `${divider}\n`
      text += `RANGE SUMMARY:\n`
      text += `• Total Employees: ${users.length}\n`
      text += `• Working Days in Period: ${workingDaysCount} days (Sundays & Festivals off)\n`
      text += `• Total Punches: ${totalPunches}\n`
      text += `• Team Avg Attendance: ${teamAvgRate}%\n`
      text += `• Total Late Arrivals: ${totalLate}\n`
      text += `${divider}\n`
      text += `EMPLOYEE RANKING (HIGHEST TO LOWEST ATTENDANCE):\n`
      text += empBreakdown.join('\n') + '\n'
      text += `${divider}\n`
      text += `Generated via Softwind Attendance Portal`
      return text
    }

    return ''
  }, [activeFilter, workerRecords, users, leaves, officeTiming, adminName, selectedMonth, customStart, customEnd])

  // Mini summary stats for header badges
  const summaryBadges = useMemo(() => {
    const now = new Date()
    const todayStr = todayDateKey(now)
    const yesterdayStr = todayDateKey(new Date(now.getTime() - 86400000))
    const curMonthKey = monthKey(now)

    if (activeFilter === 'today') {
      const recs = workerRecords.filter(r => r.date === todayStr)
      const late = recs.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
      const lvs = (leaves || []).filter(l => l.status === 'approved' && l.startDate <= todayStr && l.endDate >= todayStr).length
      return [
        { label: 'Staff', val: users.length, color: '#3D5AAE' },
        { label: 'Present', val: recs.length, color: '#2F7D4B' },
        { label: 'Late', val: late, color: '#6E4BAE' },
        { label: 'Leave', val: lvs, color: '#3D5AAE' }
      ]
    }
    if (activeFilter === 'yesterday') {
      const recs = workerRecords.filter(r => r.date === yesterdayStr)
      const late = recs.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
      return [
        { label: 'Staff', val: users.length, color: '#3D5AAE' },
        { label: 'Present', val: recs.length, color: '#2F7D4B' },
        { label: 'Late', val: late, color: '#6E4BAE' },
        { label: 'Absent', val: Math.max(0, users.length - recs.length), color: '#BC3B2C' }
      ]
    }
    if (activeFilter === 'weekly') {
      const last7Keys = []
      for (let i = 6; i >= 0; i--) {
        last7Keys.push(todayDateKey(new Date(now.getTime() - i * 86400000)))
      }
      const recs = workerRecords.filter(r => last7Keys.includes(r.date))
      const late = recs.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
      return [
        { label: 'Period', val: '7 Days', color: '#3D5AAE' },
        { label: 'Punches', val: recs.length, color: '#2F7D4B' },
        { label: 'Late', val: late, color: '#6E4BAE' },
        { label: 'Staff', val: users.length, color: '#3D5AAE' }
      ]
    }
    if (activeFilter === 'monthly') {
      const recs = workerRecords.filter(r => r.month === selectedMonth || (r.date && r.date.startsWith(selectedMonth)))
      const late = recs.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
      const mWorkingDays = Math.max(1, getMonthWorkingDays(selectedMonth).length)
      return [
        { label: 'Work Days', val: mWorkingDays, color: '#3D5AAE' },
        { label: 'Punches', val: recs.length, color: '#2F7D4B' },
        { label: 'Late', val: late, color: '#6E4BAE' },
        { label: 'Staff', val: users.length, color: '#3D5AAE' }
      ]
    }
    if (activeFilter === 'custom') {
      const sDate = customStart <= customEnd ? customStart : customEnd
      const eDate = customStart <= customEnd ? customEnd : customStart
      const daysCount = Math.max(1, getDateRangeWorkingDays(sDate, eDate).length)
      const recs = workerRecords.filter(r => r.date && r.date >= sDate && r.date <= eDate)
      const late = recs.filter(r => getAttendanceLateInfo(r, officeTiming).isLate).length
      return [
        { label: 'Work Days', val: daysCount, color: '#3D5AAE' },
        { label: 'Punches', val: recs.length, color: '#2F7D4B' },
        { label: 'Late', val: late, color: '#6E4BAE' },
        { label: 'Staff', val: users.length, color: '#3D5AAE' }
      ]
    }
    return []
  }, [activeFilter, workerRecords, users, leaves, officeTiming, selectedMonth, customStart, customEnd])

  // Share as WhatsApp Message (Sorted by %)
  const handleShareWhatsApp = () => {
    const text = reportText
    const encoded = encodeURIComponent(text)
    const waUrl = `https://api.whatsapp.com/send?text=${encoded}`
    const waScheme = `whatsapp://send?text=${encoded}`

    if (/mobile|android|iphone|ipad/i.test(navigator.userAgent)) {
      window.location.href = waScheme
      setTimeout(() => {
        window.open(waUrl, '_blank')
      }, 700)
    } else {
      window.open(waUrl, '_blank')
    }
  }

  // Share as PDF Document to WhatsApp (Web Share Level 2 on mobile)
  const handleSharePDF = async () => {
    try {
      setGeneratingPdf(true)
      const doc = generateAttendancePDF({
        activeFilter,
        users,
        workerRecords,
        leaves,
        officeTiming,
        adminName,
        selectedMonth,
        customStart,
        customEnd
      })
      const blob = doc.output('blob')
      const fileName = activeFilter === 'custom'
        ? `SWL_Attendance_RANGE_${customStart}_to_${customEnd}.pdf`
        : activeFilter === 'monthly'
        ? `SWL_Attendance_${selectedMonth}.pdf`
        : `SWL_Attendance_${activeFilter.toUpperCase()}_${todayDateKey(new Date())}.pdf`
      const file = new File([blob], fileName, { type: 'application/pdf' })

      // Check if browser supports direct file sharing (Mobile Android / iOS)
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `SWL Attendance Report (${activeFilter.toUpperCase()})`,
          text: `📄 Softwind Labs Attendance Report (${activeFilter.toUpperCase()})`
        })
      } else {
        // Desktop / Unsupported browser: Download PDF and open WhatsApp Web
        doc.save(fileName)
        const waWebUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(
          `📄 *Softwind Labs Attendance Report (${activeFilter.toUpperCase()})* has been downloaded. Attaching document below:`
        )}`
        window.open(waWebUrl, '_blank')
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('PDF share err:', err)
        alert('Could not share PDF directly: ' + err.message)
      }
    } finally {
      setGeneratingPdf(false)
    }
  }

  // Download PDF file directly
  const handleDownloadPDF = () => {
    try {
      const doc = generateAttendancePDF({
        activeFilter,
        users,
        workerRecords,
        leaves,
        officeTiming,
        adminName,
        selectedMonth,
        customStart,
        customEnd
      })
      const fileName = activeFilter === 'custom'
        ? `SWL_Attendance_RANGE_${customStart}_to_${customEnd}.pdf`
        : activeFilter === 'monthly'
        ? `SWL_Attendance_${selectedMonth}.pdf`
        : `SWL_Attendance_${activeFilter.toUpperCase()}_${todayDateKey(new Date())}.pdf`
      doc.save(fileName)
    } catch (err) {
      console.error('PDF download error:', err)
      alert('Could not download PDF: ' + err.message)
    }
  }

  const handleCopy = () => {
    const text = reportText
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 2200)
      }).catch(() => fallbackCopy(text))
    } else {
      fallbackCopy(text)
    }
  }

  const fallbackCopy = (text) => {
    try {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    } catch (_) {
      alert('Could not copy automatically. Please select the text inside preview and copy.')
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(30, 26, 20, 0.72)',
        backdropFilter: 'blur(5px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '530px',
          maxHeight: '92vh',
          background: '#FFFFFF',
          borderRadius: 12,
          boxShadow: '0 8px 24px rgba(30, 26, 20, 0.12)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          animation: 'swlModalPop 0.22s cubic-bezier(0.16, 1, 0.3, 1)'
        }}
      >
        {/* Top Header */}
        <div
          style={{
            background: '#FFFFFF',
            color: '#1E1A14',
            borderBottom: '1px solid #E6DCC8',
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 8,
                background: '#25D366',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Icons.WhatsApp size={20} color="#FFFFFF" />
            </div>
            <div>
              <div style={{ fontSize: '0.96rem', fontWeight: 600, letterSpacing: '-0.01em' }}>
                Attendance Report & PDF Share
              </div>
              <div style={{ fontSize: '0.72rem', color: '#6E6658' }}>
                Share formatted message or PDF document to WhatsApp
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              width: 30,
              height: 30,
              borderRadius: 7,
              background: '#FFFFFF',
              border: '1px solid #D3C6AC',
              color: '#3A342B',
              fontSize: '1rem',
              fontWeight: 500,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            ✕
          </button>
        </div>

        {/* Filter Selection Tabs */}
        <div style={{ padding: '14px 18px 8px 18px', background: '#FAF6EC', borderBottom: '1px solid #E6DCC8' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#544D41', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Report Timeframe:
            </div>
            <div style={{ fontSize: '0.66rem', color: '#2F7D4B', fontWeight: 500, background: '#DCEBE0', padding: '2px 7px', borderRadius: 6 }}>
              ✓ Sorted by % High to Low
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 5 }}>
            {[
              { id: 'today', label: 'Today', icon: <Glyph k="dot" /> },
              { id: 'yesterday', label: 'Yesterday', icon: '' },
              { id: 'weekly', label: 'Weekly', icon: '' },
              { id: 'monthly', label: 'Monthly', icon: <Glyph k="calendar" /> },
              { id: 'custom', label: 'Range', icon: <Glyph k="calendar" /> }
            ].map(f => {
              const active = activeFilter === f.id
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setActiveFilter(f.id)}
                  style={{
                    padding: '8px 2px',
                    borderRadius: 10,
                    border: active ? '2px solid #128C7E' : '1px solid #D3C6AC',
                    background: active ? '#EDF5EF' : '#FFFFFF',
                    color: active ? '#164428' : '#544D41',
                    fontWeight: active ? 800 : 600,
                    fontSize: '0.72rem',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 2,
                    boxShadow: active ? '0 2px 6px rgba(18, 140, 126, 0.2)' : 'none',
                    transition: 'all 0.15s'
                  }}
                >
                  <span style={{ fontSize: '0.85rem' }}>{f.icon}</span>
                  <span>{f.label}</span>
                </button>
              )
            })}
          </div>

          {/* Month Selector for Monthly Filter */}
          {activeFilter === 'monthly' && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, padding: '6px 10px', background: '#FFFFFF', borderRadius: 8, border: '1px solid #D3C6AC' }}>
              <button
                type="button"
                onClick={() => {
                  const [y, m] = selectedMonth.split('-').map(Number)
                  const prev = new Date(y, m - 2, 1)
                  const pKey = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`
                  if (pKey >= '2026-08') setSelectedMonth(pKey)
                }}
                style={{ background: '#F3EDDF', border: 'none', borderRadius: 6, padding: '4px 8px', fontWeight: 600, cursor: 'pointer' }}
              >
                ‹
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#1E1A14' }}>
                  {formatMonthLabel(selectedMonth)}
                </span>
                <input
                  type="month"
                  value={selectedMonth}
                  min="2026-08"
                  max={monthKey(new Date())}
                  onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                  style={{
                    fontSize: '0.72rem',
                    padding: '2px 4px',
                    borderRadius: 6,
                    border: '1px solid #D3C6AC',
                    color: '#1E1A14',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const [y, m] = selectedMonth.split('-').map(Number)
                  const next = new Date(y, m, 1)
                  const nKey = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`
                  if (nKey <= monthKey(new Date())) setSelectedMonth(nKey)
                }}
                disabled={selectedMonth >= monthKey(new Date())}
                style={{
                  background: selectedMonth >= monthKey(new Date()) ? '#FAF6EC' : '#F3EDDF',
                  border: 'none',
                  borderRadius: 6,
                  padding: '4px 8px',
                  fontWeight: 600,
                  cursor: selectedMonth >= monthKey(new Date()) ? 'not-allowed' : 'pointer',
                  color: selectedMonth >= monthKey(new Date()) ? '#D3C6AC' : '#1E1A14'
                }}
              >
                ›
              </button>
            </div>
          )}

          {/* Custom Date Range Picker */}
          {activeFilter === 'custom' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, padding: '8px 10px', background: '#FFFFFF', borderRadius: 8, border: '1px solid #D3C6AC', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 120 }}>
                <div style={{ fontSize: '0.62rem', fontWeight: 500, color: '#6E6658', marginBottom: 2 }}>FROM DATE</div>
                <input
                  type="date"
                  value={customStart}
                  min="2026-08-07"
                  max={customEnd || todayDateKey(new Date())}
                  onChange={(e) => e.target.value && setCustomStart(e.target.value)}
                  style={{
                    width: '100%',
                    fontSize: '0.72rem',
                    padding: '4px 6px',
                    borderRadius: 6,
                    border: '1px solid #D3C6AC',
                    color: '#1E1A14',
                    fontWeight: 600
                  }}
                />
              </div>
              <div style={{ flex: 1, minWidth: 120 }}>
                <div style={{ fontSize: '0.62rem', fontWeight: 500, color: '#6E6658', marginBottom: 2 }}>TO DATE</div>
                <input
                  type="date"
                  value={customEnd}
                  min={customStart || '2026-08-07'}
                  max={todayDateKey(new Date())}
                  onChange={(e) => e.target.value && setCustomEnd(e.target.value)}
                  style={{
                    width: '100%',
                    fontSize: '0.72rem',
                    padding: '4px 6px',
                    borderRadius: 6,
                    border: '1px solid #D3C6AC',
                    color: '#1E1A14',
                    fontWeight: 600
                  }}
                />
              </div>
            </div>
          )}

          {/* Quick Metrics Badges */}
          <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
            {summaryBadges.map((b, idx) => (
              <div
                key={idx}
                style={{
                  flex: 1,
                  background: '#FFFFFF',
                  borderRadius: 8,
                  border: '1px solid #E6DCC8',
                  padding: '5px 4px',
                  textAlign: 'center'
                }}
              >
                <div style={{ fontSize: '0.62rem', color: '#6E6658', fontWeight: 600 }}>{b.label}</div>
                <div style={{ fontSize: '0.86rem', fontWeight: 600, color: b.color, marginTop: 1 }}>{b.val}</div>
              </div>
            ))}
          </div>
        </div>

        {/* WhatsApp Preview Body */}
        <div
          className="no-scrollbar"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '14px 18px',
            background: '#EFEAE2',
            position: 'relative'
          }}
        >
          <div
            style={{
              fontSize: '0.68rem',
              color: '#54656F',
              textAlign: 'center',
              marginBottom: 8,
              fontWeight: 500
            }}
          >
            LIVE WHATSAPP PREVIEW (RANKED BY ATTENDANCE %)
          </div>

          <div
            style={{
              background: '#FFFFFF',
              borderRadius: '8px 8px 8px 2px',
              padding: '12px 14px',
              boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)',
              position: 'relative',
              maxWidth: '100%',
              border: '1px solid #E2D9C8'
            }}
          >
            {loading ? (
              <div style={{ textAlign: 'center', padding: '24px 0', color: '#6E6658', fontSize: '0.78rem' }}>
                Fetching attendance records…
              </div>
            ) : (
              <pre
                style={{
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontFamily: 'SFMono-Regular, Consolas, "Liberation Mono", Menlo, monospace',
                  fontSize: '0.73rem',
                  lineHeight: 1.48,
                  color: '#111B21',
                  margin: 0
                }}
              >
                {reportText}
              </pre>
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                gap: 4,
                marginTop: 8,
                fontSize: '0.64rem',
                color: '#667781'
              }}
            >
              <span>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              <span style={{ color: '#53BDEB', fontWeight: 'bold' }}>✓✓</span>
            </div>
          </div>
        </div>

        {/* Bottom Actions: Plain Text WhatsApp Message (Primary) */}
        <div
          style={{
            padding: '12px 18px',
            background: '#FFFFFF',
            borderTop: '1px solid #E6DCC8',
            display: 'flex',
            flexDirection: 'column',
            gap: 8
          }}
        >
          {/* Row 1: Primary Action - Send to WhatsApp & Copy Text */}
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.2fr', gap: 8 }}>
            <button
              type="button"
              onClick={handleShareWhatsApp}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                padding: '11px 16px',
                borderRadius: 10,
                background: '#25D366',
                border: 'none',
                color: '#FFFFFF',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
                boxShadow: '0 1px 2px rgba(30, 26, 20, 0.06)',
                transition: 'transform 0.15s ease'
              }}
              title="Send report directly to WhatsApp Group as Plain Text"
            >
              <Icons.WhatsApp size={18} color="#FFFFFF" />
              <span>Send to WhatsApp Group</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                padding: '11px 12px',
                borderRadius: 10,
                background: copied ? '#EDF5EF' : '#F3EDDF',
                border: copied ? '1.5px solid #2F7D4B' : '1px solid #D3C6AC',
                color: copied ? '#23683D' : '#3A342B',
                fontSize: '0.78rem',
                fontWeight: 500,
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
              title="Copy plain text message to clipboard"
            >
              <span>{copied ? '✓ Copied Text!' : 'Copy Text'}</span>
            </button>
          </div>

          {/* Row 2: Secondary / Backup PDF Options */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 2 }}>
            <span style={{ fontSize: '0.66rem', color: '#6E6658' }}>
              ✓ Plain text message • Ranked highest to lowest att. %
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                onClick={handleDownloadPDF}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#6E6658',
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  padding: '2px 4px'
                }}
                title="Download PDF backup"
              >
                Download PDF
              </button>
              <span style={{ color: '#D3C6AC', fontSize: '0.68rem' }}>•</span>
              <button
                type="button"
                onClick={handleSharePDF}
                disabled={generatingPdf}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#6E6658',
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  padding: '2px 4px'
                }}
                title="Share as PDF"
              >
                {generatingPdf ? 'Generating PDF…' : 'Share PDF'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/* =========================================================================
   15. LIVE ADMIN ATTENDANCE MANAGEMENT (ADD / EDIT / DELETE) MODAL
   ========================================================================= */
function timeStringToTimestamp(dateStr, timeStr) {
  if (!dateStr || !timeStr) return null
  const parts = String(timeStr).split(':')
  const h = parseInt(parts[0], 10)
  const m = parseInt(parts[1], 10)
  const dateParts = String(dateStr).split('-')
  const year = parseInt(dateParts[0], 10)
  const month = parseInt(dateParts[1], 10)
  const day = parseInt(dateParts[2], 10)
  const d = new Date(year, month - 1, day, isNaN(h) ? 9 : h, isNaN(m) ? 0 : m, 0)
  return Timestamp.fromDate(d)
}

function timestampToTimeString(ts) {
  if (!ts) return ''
  let d = null
  if (typeof ts?.toDate === 'function') {
    d = ts.toDate()
  } else if (ts instanceof Date) {
    d = ts
  } else if (typeof ts === 'string' || typeof ts === 'number') {
    d = new Date(ts)
  } else if (ts?.seconds) {
    d = new Date(ts.seconds * 1000)
  }
  if (!d || isNaN(d.getTime())) return ''
  const hours = String(d.getHours()).padStart(2, '0')
  const mins = String(d.getMinutes()).padStart(2, '0')
  return `${hours}:${mins}`
}

function LiveAdminAttendanceModal({ config, officeTiming, officeConfig, adminName, onClose }) {
  const isEdit = config?.mode === 'edit'
  const record = config?.record
  const preselectedUser = config?.preselectedUser

  const [usersList, setUsersList] = useState([])
  const [selectedUid, setSelectedUid] = useState(() => {
    if (isEdit) return record?.uid || ''
    return preselectedUser?.uid || ''
  })
  const [date, setDate] = useState(() => {
    if (isEdit) return record?.date || todayDateKey()
    return todayDateKey()
  })
  const [checkInTimeStr, setCheckInTimeStr] = useState(() => {
    if (isEdit && record?.checkInTime) {
      return timestampToTimeString(record.checkInTime)
    }
    const now = new Date()
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  })
  const [checkOutTimeStr, setCheckOutTimeStr] = useState(() => {
    if (isEdit && record?.checkOutTime) {
      return timestampToTimeString(record.checkOutTime)
    }
    return ''
  })
  const [statusOverride, setStatusOverride] = useState(() => {
    if (isEdit && record?.status) return record.status
    return 'auto'
  })
  const [note, setNote] = useState(() => {
    if (isEdit && record?.adminNote) return record.adminNote
    return ''
  })
  const [saving, setSaving] = useState(false)
  const [savedNotice, setSavedNotice] = useState('')

  // Stream registered users list
  useEffect(() => {
    if (!isFirebaseConfigured || !db) return
    const unsub = onSnapshot(collection(db, 'users'), (snap) => {
      const list = snap.docs.map(d => ({ uid: d.id, ...d.data() }))
      const emps = list.filter(u => !isUserAdmin(u))
      setUsersList(emps)
      if (!selectedUid && emps.length > 0 && !isEdit) {
        setSelectedUid(emps[0].uid)
      }
    })
    return () => unsub()
  }, [isEdit, selectedUid])

  const selectedUser = useMemo(() => {
    if (isEdit) {
      return {
        uid: record?.uid,
        name: record?.name,
        email: record?.email,
        photoURL: record?.photoURL || record?.checkInSelfieUrl
      }
    }
    return usersList.find(u => u.uid === selectedUid) || preselectedUser || null
  }, [isEdit, record, usersList, selectedUid, preselectedUser])

  // Live evaluation of check-in time against Admin's Office Timing
  const punchLatePreview = useMemo(() => {
    if (!date || !checkInTimeStr) return { isLate: false, lateMinutes: 0 }
    const parts = checkInTimeStr.split(':')
    const h = parseInt(parts[0], 10)
    const m = parseInt(parts[1], 10)
    const dateParts = date.split('-')
    const yr = parseInt(dateParts[0], 10)
    const mo = parseInt(dateParts[1], 10)
    const da = parseInt(dateParts[2], 10)
    const tempDate = new Date(yr, mo - 1, da, isNaN(h) ? 9 : h, isNaN(m) ? 0 : m, 0)
    return checkIsPunchLate(tempDate, officeTiming)
  }, [date, checkInTimeStr, officeTiming])

  async function handleSave(e) {
    e.preventDefault()
    if (!selectedUid && !isEdit) {
      alert('Please select an employee.')
      return
    }
    if (!date) {
      alert('Please select date.')
      return
    }
    if (!checkInTimeStr) {
      alert('Please enter Check-In time.')
      return
    }

    setSaving(true)
    try {
      const inTimestamp = timeStringToTimestamp(date, checkInTimeStr)
      const outTimestamp = checkOutTimeStr ? timeStringToTimestamp(date, checkOutTimeStr) : null
      const month = date.slice(0, 7)

      const isLate = punchLatePreview.isLate
      const lateMinutes = punchLatePreview.lateMinutes

      let finalStatus = 'present'
      if (statusOverride !== 'auto') {
        finalStatus = statusOverride
      } else {
        if (outTimestamp) {
          finalStatus = isLate ? 'late' : 'completed'
        } else {
          finalStatus = isLate ? 'late' : 'present'
        }
      }

      const defaultLoc = {
        latitude: officeConfig?.latitude ? Number(officeConfig.latitude) : 27.146053,
        longitude: officeConfig?.longitude ? Number(officeConfig.longitude) : 78.041087,
        accuracy: 5.0
      }

      const userPhoto = selectedUser?.photoURL || record?.checkInSelfieUrl || record?.selfieUrl || null

      if (isEdit && record?.id) {
        const docRef = doc(db, 'attendance', record.id)
        const updatePayload = {
          date,
          month,
          checkInTime: inTimestamp,
          checkOutTime: outTimestamp,
          isLate,
          lateMinutes,
          status: finalStatus,
          adminNote: note ? note.trim() : null,
          manualAdjustment: true,
          adjustedBy: adminName,
          updatedAt: serverTimestamp()
        }
        if (outTimestamp) {
          updatePayload.checkOutPhotoUrl = record.checkOutPhotoUrl || userPhoto
          updatePayload.checkOutSelfieUrl = record.checkOutSelfieUrl || userPhoto
          updatePayload.checkOutLocation = record.checkOutLocation || defaultLoc
        } else {
          updatePayload.checkOutPhotoUrl = null
          updatePayload.checkOutSelfieUrl = null
          updatePayload.checkOutLocation = null
        }
        await updateDoc(docRef, updatePayload)
        setSavedNotice('✓ Attendance updated successfully!')
      } else {
        let boundDevice = 'Manual Entry (Admin)'
        let boundDeviceId = 'manual-' + selectedUid.slice(0, 8)
        if (selectedUser?.boundDeviceName || selectedUser?.boundPhoneModel) {
          boundDevice = selectedUser.boundDeviceName || selectedUser.boundPhoneModel
        }
        if (selectedUser?.boundDeviceId) {
          boundDeviceId = selectedUser.boundDeviceId
        }

        await addDoc(collection(db, 'attendance'), {
          uid: selectedUid,
          name: selectedUser?.name || 'Employee',
          email: selectedUser?.email || '',
          date,
          month,
          checkInTime: inTimestamp,
          checkInPhotoUrl: userPhoto,
          checkInSelfieUrl: userPhoto,
          selfieUrl: userPhoto,
          checkInLocation: defaultLoc,
          deviceId: boundDeviceId,
          deviceName: boundDevice,
          checkOutTime: outTimestamp,
          checkOutPhotoUrl: outTimestamp ? userPhoto : null,
          checkOutSelfieUrl: outTimestamp ? userPhoto : null,
          checkOutLocation: outTimestamp ? defaultLoc : null,
          isLate,
          lateMinutes,
          status: finalStatus,
          manualEntry: true,
          addedBy: adminName,
          adminNote: note ? note.trim() : null,
          createdAt: inTimestamp
        })
        setSavedNotice('✓ Attendance record created successfully!')
      }

      setTimeout(() => {
        onClose()
      }, 800)
    } catch (err) {
      alert('Error saving record: ' + (err.message || 'Operation failed'))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!isEdit || !record?.id) return
    const confirmed = window.confirm(
      `Are you sure you want to delete this attendance record for ${selectedUser?.name || record?.name || 'Employee'} on ${date}?\n\nThis action cannot be undone.`
    )
    if (!confirmed) return

    setSaving(true)
    try {
      await deleteDoc(doc(db, 'attendance', record.id))
      setSavedNotice('✓ Attendance record deleted!')
      setTimeout(() => {
        onClose()
      }, 700)
    } catch (err) {
      alert('Error deleting record: ' + (err.message || 'Permission denied'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(30, 26, 20, 0.75)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
      onClick={onClose}
    >
      <div
        className="no-scrollbar"
        style={{
          background: '#FFFFFF',
          borderRadius: 12,
          padding: '20px 22px',
          maxWidth: 400,
          width: '100%',
          maxHeight: '90vh',
          overflowY: 'auto',
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
          boxShadow: '0 8px 24px rgba(30, 26, 20, 0.12)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: '0 0 3px 0', fontSize: '1rem', color: '#1E1A14', fontWeight: 600 }}>
              {isEdit ? 'Edit Attendance Punch' : 'Manual Attendance Punch'}
            </h3>
            <p style={{ margin: 0, fontSize: '0.72rem', color: '#6E6658' }}>
              {isEdit
                ? 'Update check-in / check-out times, status, or remove accidental punch.'
                : 'Add missing attendance punch for employee who forgot to clock in.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              border: 'none',
              background: '#F3EDDF',
              color: '#6E6658',
              borderRadius: '50%',
              width: 28,
              height: 28,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 600
            }}
          >
            ✕
          </button>
        </div>

        {savedNotice && (
          <div style={{ background: '#EDF5EF', color: '#164428', padding: '8px 12px', borderRadius: 8, fontSize: '0.75rem', fontWeight: 500, marginBottom: 12, textAlign: 'center' }}>
            {savedNotice}
          </div>
        )}

        <form onSubmit={handleSave}>
          {/* Employee Selection */}
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B', display: 'block', marginBottom: 4 }}>
              Employee
            </label>
            {isEdit ? (
              <div style={{ background: '#FAF6EC', border: '1px solid #E6DCC8', borderRadius: 8, padding: '8px 10px', display: 'flex', alignItems: 'center', gap: 10 }}>
                <UserAvatar name={record?.name || 'Employee'} photoURL={selectedUser?.photoURL} size={32} />
                <div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#1E1A14' }}>
                    {record?.name || 'Employee'}
                  </div>
                  <div style={{ fontSize: '0.65rem', color: '#6E6658' }}>
                    {record?.email || selectedUser?.email}
                  </div>
                </div>
              </div>
            ) : (
              <select
                required
                value={selectedUid}
                onChange={(e) => setSelectedUid(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  borderRadius: 8,
                  border: '1.5px solid #D3C6AC',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  boxSizing: 'border-box',
                  background: '#FAF6EC',
                  outline: 'none'
                }}
              >
                {usersList.length === 0 && <option value="">Loading employees...</option>}
                {usersList.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Date Picker */}
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B', display: 'block', marginBottom: 4 }}>
              Date
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: 8,
                border: '1.5px solid #D3C6AC',
                fontSize: '0.82rem',
                fontWeight: 500,
                boxSizing: 'border-box',
                background: '#FAF6EC'
              }}
            />
          </div>

          {/* Check-In Time & Late Preview */}
          <div style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B' }}>
                Check-In Time
              </label>
              <span
                style={{
                  fontSize: '0.65rem',
                  fontWeight: 600,
                  padding: '1px 6px',
                  borderRadius: 4,
                  background: punchLatePreview.isLate ? '#E9E1F5' : '#EDF5EF',
                  color: punchLatePreview.isLate ? '#4A3282' : '#1C5532'
                }}
              >
                {punchLatePreview.isLate ? `Late (+${punchLatePreview.lateMinutes}m)` : 'On-Time'}
              </span>
            </div>
            <input
              type="time"
              required
              value={checkInTimeStr}
              onChange={(e) => setCheckInTimeStr(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: 8,
                border: '1.5px solid #D3C6AC',
                fontSize: '0.82rem',
                fontWeight: 500,
                boxSizing: 'border-box',
                background: '#FAF6EC'
              }}
            />
            <span style={{ fontSize: '0.64rem', color: '#6E6658', marginTop: 3, display: 'block' }}>
              Shift Cutoff: <strong>{formatTime24to12(officeTiming?.startTime || '09:00')}</strong> (+{officeTiming?.graceMinutes != null ? officeTiming.graceMinutes : 30}m grace)
            </span>
          </div>

          {/* Check-Out Time */}
          <div style={{ marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B' }}>
                Check-Out Time (Optional)
              </label>
              {checkOutTimeStr && (
                <button
                  type="button"
                  onClick={() => setCheckOutTimeStr('')}
                  style={{
                    border: 'none',
                    background: '#FBEEEC',
                    color: '#A82F22',
                    fontSize: '0.62rem',
                    fontWeight: 500,
                    padding: '2px 6px',
                    borderRadius: 4,
                    cursor: 'pointer'
                  }}
                  title="Clear departure to keep shift active"
                >
                  ✕ Clear Check-Out
                </button>
              )}
            </div>
            <input
              type="time"
              value={checkOutTimeStr}
              onChange={(e) => setCheckOutTimeStr(e.target.value)}
              placeholder="--:--"
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: 8,
                border: '1.5px solid #D3C6AC',
                fontSize: '0.82rem',
                fontWeight: 500,
                boxSizing: 'border-box',
                background: '#FAF6EC'
              }}
            />
            <span style={{ fontSize: '0.64rem', color: '#6E6658', marginTop: 3, display: 'block' }}>
              {checkOutTimeStr
                ? `Punch will be recorded as completed at ${formatTime24to12(checkOutTimeStr)}.`
                : 'Leave blank if employee is currently working (Active Shift).'}
            </span>
          </div>

          {/* Status Override */}
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B', display: 'block', marginBottom: 4 }}>
              Status
            </label>
            <select
              value={statusOverride}
              onChange={(e) => setStatusOverride(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: 8,
                border: '1.5px solid #D3C6AC',
                fontSize: '0.8rem',
                fontWeight: 600,
                boxSizing: 'border-box',
                background: '#FAF6EC'
              }}
            >
              <option value="auto">Auto (Calculate based on office timings)</option>
              <option value="present">Present (On-Time)</option>
              <option value="late">Late Arrival</option>
              <option value="completed">Completed Shift</option>
            </select>
          </div>

          {/* Admin Note */}
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: '0.72rem', fontWeight: 500, color: '#3A342B', display: 'block', marginBottom: 4 }}>
              Admin Adjustment Note (Optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Employee forgot to checkout / Commute delay"
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: 8,
                border: '1.5px solid #D3C6AC',
                fontSize: '0.78rem',
                boxSizing: 'border-box',
                background: '#FAF6EC'
              }}
            />
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: 8, marginBottom: isEdit ? 10 : 0 }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                flex: 1,
                padding: '9px',
                background: '#F3EDDF',
                color: '#544D41',
                border: 'none',
                borderRadius: 10,
                fontWeight: 500,
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                flex: 1.4,
                padding: '9px',
                background: savedNotice ? '#2F7D4B' : '#23409A',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: 10,
                fontWeight: 600,
                cursor: saving ? 'wait' : 'pointer'
              }}
            >
              {savedNotice ? '✓ Saved!' : (saving ? 'Saving…' : (isEdit ? '✓ Update Punch' : '+ Save Punch'))}
            </button>
          </div>

          {/* Danger Zone: Delete Punch in Edit Mode */}
          {isEdit && (
            <div style={{ paddingTop: 10, borderTop: '1px solid #F3EDDF' }}>
              <button
                type="button"
                disabled={saving}
                onClick={handleDelete}
                style={{
                  width: '100%',
                  padding: '8px',
                  background: '#FBEEEC',
                  color: '#A82F22',
                  border: '1px solid #ECB9B1',
                  borderRadius: 10,
                  fontSize: '0.75rem',
                  fontWeight: 500,
                  cursor: 'pointer'
                }}
              >
                Delete This Attendance Record
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  )
}
