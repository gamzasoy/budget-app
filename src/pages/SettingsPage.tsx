import { useLiveQuery } from 'dexie-react-hooks'
import { TX_TYPES } from '../lib/txType'
import { useEffect, useRef, useState } from 'react'
import { AccountSheet } from '../components/AccountSheet'
import { BudgetEditor } from '../components/BudgetEditor'
import { PinSetup } from '../components/PinSetup'
import { TransferSheet } from '../components/TransferSheet'
import { useAccountSummaries } from '../db/accounts'
import { accountIcon } from '../lib/accounts'
import { LOCK_DELAYS, loadLock, saveLock } from '../lib/pin'
import { setThemePref, useThemePref, type ThemePref } from '../lib/theme'
import { CategoryEditor } from '../components/CategoryEditor'
import { RecurringSection } from '../components/RecurringSection'
import { TemplateSection } from '../components/TemplateSection'
import { useMonthBudgets } from '../db/budgets'
import { TOTAL_BUDGET } from '../lib/budget'
import { currentMonth, formatMonth } from '../lib/date'
import { formatWon } from '../lib/money'
import { exportBackup, exportCsv, importBackup, LAST_BACKUP_KEY } from '../db/backupIo'
import { db, getMeta } from '../db/db'
import { useAccounts, useCategories } from '../db/hooks'
import type { Category, TxType } from '../db/types'

export function SettingsPage({ onToast }: { onToast: (message: string) => void }) {
  return (
    <div className="space-y-5">
      <h1 className="flex items-center gap-2 px-1 font-cute text-2xl">
        <span>🎀</span> 설정
      </h1>
      <div className="space-y-5 wide:grid wide:grid-cols-2 wide:items-start wide:gap-6 wide:space-y-0">
        <div className="space-y-5">
          <BudgetSection />
          <RecurringSection onToast={onToast} />
          <TemplateSection />
          <BackupSection onToast={onToast} />
          <LockSection onToast={onToast} />
          <DisplaySection />
          <AccountSection onToast={onToast} />
        </div>
        <CategorySection />
      </div>
      <p className="pb-4 text-center font-cute text-xs text-ink-soft">
        🐷 모든 데이터는 이 기기의 브라우저에만 저장돼요
      </p>
    </div>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-1 font-cute text-ink-soft">{title}</h2>
      <div className="overflow-hidden rounded-[28px] bg-card shadow-soft">{children}</div>
    </section>
  )
}

function BudgetSection() {
  const month = currentMonth()
  const budgets = useMonthBudgets(month)
  const [open, setOpen] = useState(false)
  const total = budgets.get(TOTAL_BUDGET)
  const catCount = [...budgets.keys()].filter((k) => k !== TOTAL_BUDGET).length

  return (
    <Card title="🎯 예산">
      <div className="flex items-center gap-3 p-4">
        <div className="flex-1 text-sm text-ink-soft">
          <p>
            {formatMonth(month)} 전체 예산:{' '}
            <span className="font-cute text-ink">{total ? formatWon(total) : '없음'}</span>
          </p>
          <p>카테고리 예산 {catCount}개</p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="press rounded-2xl bg-rose-400 px-4 py-2.5 font-cute text-white shadow-cute"
        >
          예산 정하기
        </button>
      </div>
      {open && <BudgetEditor month={month} onClose={() => setOpen(false)} />}
    </Card>
  )
}

function BackupSection({ onToast }: { onToast: (message: string) => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const info = useLiveQuery(async () => ({
    count: await db.transactions.count(),
    last: await getMeta<number>(LAST_BACKUP_KEY),
  }))

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted)
  }, [])

  async function onExport() {
    try {
      await exportBackup()
    } catch (e) {
      alert(`백업 실패: ${(e as Error).message}`)
    }
  }

  async function onExportCsv() {
    try {
      const txs = await db.transactions.toArray()
      if (txs.length === 0) return onToast('아직 내보낼 거래가 없어요')
      const r = await exportCsv(txs)
      if (r === 'downloaded') onToast(`📊 전체 ${txs.length.toLocaleString('ko-KR')}건을 CSV 파일로 저장했어요`)
    } catch (e) {
      alert(`내보내기 실패: ${(e as Error).message}`)
    }
  }

  async function onImport(file: File) {
    if (!confirm('지금 데이터를 모두 지우고 백업 파일 내용으로 바꿀까요?\n되돌릴 수 없어요.')) return
    try {
      const n = await importBackup(file)
      alert(`복원 완료! 거래 ${n}건을 불러왔어요.`)
    } catch (e) {
      alert(`복원 실패: ${(e as Error).message}`)
    }
  }

  return (
    <Card title="💾 백업">
      <div className="space-y-1 px-4 pt-4 text-sm text-ink-soft">
        <p>저장된 거래 {info?.count ?? 0}건</p>
        <p>
          마지막 백업:{' '}
          {info?.last ? (
            new Date(info.last).toLocaleString('ko-KR')
          ) : (
            <span className="text-amber-600">아직 없어요</span>
          )}
        </p>
        {persisted === false && (
          <p className="text-xs text-amber-600">
            브라우저가 저장 공간을 지울 수 있는 상태예요. 홈 화면에 추가해서 쓰고, 백업을 자주 해 주세요.
          </p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 p-4">
        <button
          type="button"
          onClick={onExport}
          className="press rounded-2xl bg-rose-400 py-3 font-cute text-white shadow-cute"
        >
          백업 파일 저장
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="press rounded-2xl bg-rose-50 py-3 font-cute text-rose-500"
        >
          백업에서 복원
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) onImport(f)
          }}
        />
      </div>
      <div className="border-t border-dashed border-rose-100 px-4 py-3">
        <button
          type="button"
          onClick={onExportCsv}
          className="press w-full rounded-2xl bg-emerald-50 py-3 font-cute text-emerald-700"
        >
          📊 엑셀로 보기 (CSV 저장)
        </button>
        <p className="mt-1.5 px-1 text-[11px] text-ink-soft">
          전체 거래를 엑셀·구글 시트에서 열 수 있는 파일로 저장해요. 기간이나 카테고리를 골라서 저장하려면 내역 → 🔍
          검색에서 하세요. CSV는 보기용이라 복원에는 백업 파일을 쓰세요.
        </p>
      </div>
    </Card>
  )
}

const chip = (on: boolean) =>
  `press flex-1 rounded-2xl py-2.5 font-cute text-sm ${on ? 'bg-rose-400 text-white shadow-cute' : 'bg-cream text-ink-soft'}`

function DisplaySection() {
  const pref = useThemePref()
  const options: [ThemePref, string][] = [
    ['system', '📱 폰 설정대로'],
    ['light', '☀️ 밝게'],
    ['dark', '🌙 어둡게'],
  ]
  return (
    <Card title="🌙 화면 모드">
      <div className="flex gap-2 p-4">
        {options.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={pref === id}
            onClick={() => setThemePref(id)}
            className={chip(pref === id)}
          >
            {label}
          </button>
        ))}
      </div>
    </Card>
  )
}

function LockSection({ onToast }: { onToast: (message: string) => void }) {
  const [config, setConfig] = useState(loadLock)
  const [mode, setMode] = useState<'set' | 'change' | 'off' | null>(null)

  function setDelay(delay: number) {
    if (!config) return
    const next = { ...config, delay }
    saveLock(next)
    setConfig(next)
  }

  return (
    <Card title="🔒 앱 잠금">
      <div className="space-y-3 p-4">
        <p className="text-sm text-ink-soft">
          {config
            ? '켜져 있어요. 앱을 열 때 PIN 네 자리를 물어봐요.'
            : '앱을 열 때 PIN 네 자리를 물어봐요. 폰을 다른 사람이 잠깐 볼 때 좋아요.'}
        </p>
        {config ? (
          <>
            <div>
              <p className="mb-1.5 px-1 font-cute text-xs text-ink-soft">다른 앱에 갔다가 돌아오면</p>
              <div className="flex gap-2">
                {LOCK_DELAYS.map((d) => (
                  <button
                    key={d.sec}
                    type="button"
                    aria-pressed={config.delay === d.sec}
                    onClick={() => setDelay(d.sec)}
                    className={chip(config.delay === d.sec)}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('change')}
                className="press rounded-2xl bg-rose-50 py-3 font-cute text-rose-500"
              >
                🔑 PIN 바꾸기
              </button>
              <button
                type="button"
                onClick={() => setMode('off')}
                className="press rounded-2xl bg-cream py-3 font-cute text-ink-soft"
              >
                🔓 잠금 끄기
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setMode('set')}
            className="press w-full rounded-2xl bg-rose-400 py-3 font-cute text-white shadow-cute"
          >
            🔒 PIN 만들기
          </button>
        )}
        <p className="px-1 text-[11px] leading-relaxed text-ink-soft">
          PIN을 잊으면 되찾을 수 없고, 데이터를 모두 지워야 다시 쓸 수 있어요. 백업을 꼭 해 두세요.
        </p>
      </div>
      {mode && (
        <PinSetup
          mode={mode}
          onClose={() => setMode(null)}
          onDone={(message) => {
            setMode(null)
            setConfig(loadLock())
            onToast(message)
          }}
        />
      )}
    </Card>
  )
}

function CategorySection() {
  const categories = useCategories()
  const [type, setType] = useState<TxType>('expense')
  const [editing, setEditing] = useState<Category | 'new' | null>(null)
  const list = (categories ?? []).filter((c) => c.type === type)

  async function move(index: number, delta: number) {
    const a = list[index]
    const b = list[index + delta]
    if (!a || !b) return
    // 순서를 0..n으로 다시 매기면서 두 개를 바꾼다.
    const reordered = [...list]
    reordered[index] = b
    reordered[index + delta] = a
    await db.transaction('rw', db.categories, () =>
      Promise.all(reordered.map((c, i) => db.categories.update(c.id, { order: i }))),
    )
  }

  return (
    <Card title="🍭 카테고리">
      <div className="flex gap-2 p-3">
        {TX_TYPES.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={type === t.id}
            onClick={() => setType(t.id)}
            className={`press rounded-full px-3.5 py-1 font-cute text-sm ${type === t.id ? 'bg-rose-400 text-white' : 'bg-rose-50 text-ink-soft'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <ul>
        {list.map((c, i) => (
          <li key={c.id} className="flex items-center gap-2 border-t border-rose-50 px-4 py-2">
            <button
              type="button"
              onClick={() => setEditing(c)}
              className={`flex flex-1 items-center gap-3 py-1 text-left ${c.hidden ? 'opacity-40' : ''}`}
            >
              <span
                className="flex h-9 w-9 items-center justify-center rounded-xl text-xl"
                style={{ backgroundColor: `${c.color}26` }}
              >
                {c.icon}
              </span>
              <span>{c.name}</span>
              {c.hidden && <span className="font-cute text-xs text-ink-soft">(숨김)</span>}
            </button>
            {c.hidden && (
              <button
                type="button"
                onClick={() => db.categories.update(c.id, { hidden: false })}
                className="press rounded-full bg-rose-50 px-2.5 py-1 font-cute text-xs text-rose-500"
              >
                보이기
              </button>
            )}
            <button
              type="button"
              aria-label="위로"
              disabled={i === 0}
              onClick={() => move(i, -1)}
              className="h-8 w-8 rounded-lg text-ink-soft disabled:opacity-20"
            >
              ↑
            </button>
            <button
              type="button"
              aria-label="아래로"
              disabled={i === list.length - 1}
              onClick={() => move(i, 1)}
              className="h-8 w-8 rounded-lg text-ink-soft disabled:opacity-20"
            >
              ↓
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => setEditing('new')}
        className="w-full border-t border-rose-50 py-3 font-cute text-rose-400"
      >
        + 카테고리 추가
      </button>
      {editing && (
        <CategoryEditor
          type={type}
          editing={editing === 'new' ? undefined : editing}
          nextOrder={list.length}
          onClose={() => setEditing(null)}
        />
      )}
    </Card>
  )
}

function AccountSection({ onToast }: { onToast: (message: string) => void }) {
  const accounts = useAccounts()
  const month = currentMonth()
  const summaries = useAccountSummaries(month)
  const [openId, setOpenId] = useState<number | null>(null)
  const [transferFrom, setTransferFrom] = useState<number | null>(null)
  const open = summaries?.find((s) => s.account.id === openId)

  async function add() {
    const name = prompt('결제수단 이름 (예: 신한카드)')?.trim()
    if (!name) return
    await db.accounts.add({ name: name.slice(0, 15), order: accounts?.length ?? 0 })
  }

  async function rename(id: number, current: string) {
    const name = prompt('새 이름', current)?.trim()
    if (!name || name === current) return
    await db.accounts.update(id, { name: name.slice(0, 15) })
  }

  async function remove(id: number, name: string) {
    if ((accounts?.length ?? 0) <= 1) return alert('결제수단은 하나 이상 있어야 해요.')
    const rules = await db.recurrings.where('accountId').equals(id).count()
    if (rules > 0) return alert(`'${name}'을(를) 쓰는 고정지출이 ${rules}개 있어서 지울 수 없어요.`)
    const used = await db.transactions.where('accountId').equals(id).count()
    if (used > 0) return alert(`'${name}'(으)로 적은 거래가 ${used}건 있어서 지울 수 없어요.`)
    if (!confirm(`'${name}'을(를) 삭제할까요?`)) return
    await db.transaction('rw', db.accounts, db.templates, async () => {
      await db.accounts.delete(id)
      await db.templates.where('accountId').equals(id).delete()
    })
  }

  return (
    <Card title="💳 결제수단">
      <ul>
        {accounts?.map((a, i) => (
          <li key={a.id} className={`flex items-center gap-2 px-4 py-3 ${i > 0 ? 'border-t border-rose-50' : ''}`}>
            <button
              type="button"
              onClick={() => setOpenId(a.id)}
              aria-label={`${a.name} 잔액`}
              className="press flex min-w-0 flex-1 items-center gap-2 text-left"
            >
              <span>{accountIcon(a.name)}</span>
              <span className="min-w-0">
                <span className="block truncate">{a.name}</span>
                <span className="block text-xs text-ink-soft">
                  {(() => {
                    const b = summaries?.find((x) => x.account.id === a.id)?.balance
                    return b == null ? '잔액 관리 안 함 ›' : `잔액 ${formatWon(b)} ›`
                  })()}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => rename(a.id, a.name)}
              className="press px-2 font-cute text-sm text-ink-soft"
            >
              이름 변경
            </button>
            <button
              type="button"
              onClick={() => remove(a.id, a.name)}
              className="press px-2 font-cute text-sm text-rose-500"
            >
              삭제
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={add} className="w-full border-t border-rose-50 py-3 font-cute text-rose-400">
        + 결제수단 추가
      </button>
      {open && (
        <AccountSheet
          key={open.account.id}
          summary={open}
          month={month}
          onClose={() => setOpenId(null)}
          onTransfer={() => {
            setOpenId(null)
            setTransferFrom(open.account.id)
          }}
          onToast={onToast}
        />
      )}
      {transferFrom !== null && summaries && (
        <TransferSheet
          summaries={summaries}
          initialFrom={transferFrom}
          onClose={() => setTransferFrom(null)}
          onToast={onToast}
        />
      )}
    </Card>
  )
}
