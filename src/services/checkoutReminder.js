/**
 * Checkout reminder: a voice notification shortly before the shift ends,
 * for an employee who has checked in today but not checked out yet.
 *
 * - Android app (Capacitor): scheduled with the phone's alarm system, so it
 *   rings even if the app is closed. The sound is res/raw/checkout_reminder.wav
 *   ("Please check out in the Softwind attendance app").
 * - Website: only while the page is open (browsers cannot schedule alerts for
 *   a closed tab). Shows a browser notification and speaks the message.
 *
 * Reminders are cancelled as soon as the employee checks out.
 */
import { useEffect } from 'react'
import { Capacitor } from '@capacitor/core'
import { collection, query, where, onSnapshot } from 'firebase/firestore'
import { db, isFirebaseConfigured } from '../firebase'
import { todayDateKey } from '../utils/dateHelpers'

const CHANNEL_ID = 'checkout-reminder'
const SOUND_FILE = 'checkout_reminder.wav'
// Minutes before the shift end time at which to remind
const REMIND_BEFORE_MIN = [15, 5]
// Fixed ids so a new schedule replaces the old one instead of piling up
const NOTIFICATION_IDS = [7101, 7102]

const isNative = () => {
  try { return Capacitor.isNativePlatform() } catch { return false }
}

let pluginPromise = null
function getPlugin() {
  if (!pluginPromise) {
    pluginPromise = import('@capacitor/local-notifications')
      .then((m) => m.LocalNotifications)
      .catch(() => null)
  }
  return pluginPromise
}

let channelReady = false
async function ensureNativeReady(LN) {
  let perm = await LN.checkPermissions()
  if (perm.display !== 'granted') perm = await LN.requestPermissions()
  if (perm.display !== 'granted') return false
  if (!channelReady) {
    await LN.createChannel({
      id: CHANNEL_ID,
      name: 'Checkout reminder',
      description: 'Voice reminder to check out before the shift ends',
      importance: 5,
      visibility: 1,
      sound: SOUND_FILE,
      vibration: true,
      lights: true,
    })
    channelReady = true
  }
  return true
}

/** Reminder times for today, based on the admin's shift end time ("HH:MM"). */
function reminderTimes(officeTiming) {
  const [h, m] = String(officeTiming?.endTime || '18:00').split(':').map((n) => parseInt(n, 10))
  const end = new Date()
  end.setHours(isNaN(h) ? 18 : h, isNaN(m) ? 0 : m, 0, 0)
  return REMIND_BEFORE_MIN.map((before) => new Date(end.getTime() - before * 60000))
}

function endTimeLabel(officeTiming) {
  const [h, m] = String(officeTiming?.endTime || '18:00').split(':').map((n) => parseInt(n, 10))
  const d = new Date(); d.setHours(isNaN(h) ? 18 : h, isNaN(m) ? 0 : m, 0, 0)
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
}

// ---------- Website fallback (page open only) ----------
let webTimers = []
function clearWeb() {
  webTimers.forEach(clearTimeout)
  webTimers = []
}
function speak(text) {
  try {
    if (!('speechSynthesis' in window)) return
    const u = new SpeechSynthesisUtterance(text)
    u.lang = 'en-IN'
    u.rate = 0.95
    window.speechSynthesis.speak(u)
  } catch { /* ignore */ }
}
function scheduleWeb(times, body) {
  clearWeb()
  const now = Date.now()
  times.forEach((t) => {
    const ms = t.getTime() - now
    if (ms <= 0) return
    webTimers.push(setTimeout(() => {
      try {
        if ('Notification' in window && Notification.permission === 'granted') {
          new Notification('Please check out', { body, icon: '/icon-192.png', tag: 'swl-checkout-reminder' })
        }
      } catch { /* ignore */ }
      speak('Attention please. Your shift is ending soon. Please check out in the Softwind attendance app.')
    }, ms))
  })
}

// ---------- Public API ----------
export async function cancelCheckoutReminders() {
  clearWeb()
  if (!isNative()) return
  const LN = await getPlugin()
  if (!LN) return
  try { await LN.cancel({ notifications: NOTIFICATION_IDS.map((id) => ({ id })) }) } catch { /* ignore */ }
}

export async function scheduleCheckoutReminders(officeTiming) {
  const times = reminderTimes(officeTiming)
  const body = `Your shift ends at ${endTimeLabel(officeTiming)}. Tap to open the app and check out.`
  if (!isNative()) {
    scheduleWeb(times, body)
    return
  }
  const LN = await getPlugin()
  if (!LN) return
  try {
    if (!(await ensureNativeReady(LN))) return
    await LN.cancel({ notifications: NOTIFICATION_IDS.map((id) => ({ id })) }).catch(() => {})
    const now = Date.now()
    const notifications = times
      .map((at, i) => ({ at, id: NOTIFICATION_IDS[i] }))
      .filter(({ at }) => at.getTime() > now)
      .map(({ at, id }) => ({
        id,
        title: 'Please check out',
        body,
        channelId: CHANNEL_ID,
        sound: SOUND_FILE,
        smallIcon: 'ic_stat_swl',
        iconColor: '#0B4DA2',
        schedule: { at, allowWhileIdle: true },
      }))
    if (notifications.length) await LN.schedule({ notifications })
  } catch (e) {
    console.warn('Checkout reminder could not be scheduled:', e)
  }
}

/**
 * Keeps today's reminders in step with the employee's own attendance record:
 * checked in and not checked out -> reminders set; otherwise -> cancelled.
 */
export function useCheckoutReminder({ user, isAdmin, officeTiming }) {
  const endTime = officeTiming?.endTime
  useEffect(() => {
    if (!user?.uid || isAdmin) { cancelCheckoutReminders(); return }
    if (!isFirebaseConfigured || !db) return
    const q = query(
      collection(db, 'attendance'),
      where('uid', '==', user.uid),
      where('date', '==', todayDateKey())
    )
    const unsub = onSnapshot(q, (snap) => {
      const rec = snap.empty ? null : snap.docs[0].data()
      if (rec?.checkInTime && !rec?.checkOutTime) scheduleCheckoutReminders({ endTime })
      else cancelCheckoutReminders()
    }, () => {})
    return () => { unsub(); clearWeb() }
  }, [user?.uid, isAdmin, endTime])
}
