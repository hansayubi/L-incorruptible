import { Link } from "react-router";
import { L } from "@/components/i18n/LangProvider";
import type { Localized } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";

type Loc = Exclude<Localized, string>;

/** Panduan Keuangan (PRIVAT — hanya dev, lihat route di App.tsx). Isi: cara kerja anggaran Projected yang berantai otomatis. Lima bahasa. */
const UI: Record<"kicker" | "title" | "note" | "back", Loc> = {
  kicker: { en: "Finance", id: "Keuangan", fr: "Finances", ja: "家計", shk: "The Treasury" },
  title: {
    en: "Projected Budget Guide",
    id: "Panduan Anggaran Projected",
    fr: "Guide du budget prévisionnel",
    ja: "予算（Projected）ガイド",
    shk: "A Guide to the Projected Reckoning",
  },
  note: {
    en: "Private page (shown only on the laptop in dev mode).",
    id: "Halaman pribadi (hanya tampil di laptop saat mode dev).",
    fr: "Page privée (visible uniquement sur l'ordinateur en mode dev).",
    ja: "非公開ページ（開発モードのノートPCでのみ表示）。",
    shk: "A private page, seen only upon the owner's own laptop in dev mode.",
  },
  back: {
    en: "← Back to Cash Flow",
    id: "← Kembali ke Cash Flow",
    fr: "← Retour au Cash Flow",
    ja: "← Cash Flow に戻る",
    shk: "← Return to Cash Flow",
  },
};

const SECTIONS: { title: Loc; body: Loc[] }[] = [
  {
    title: {
      en: "Projected fills itself every month",
      id: "Projected terisi otomatis tiap bulan",
      fr: "Le prévisionnel se remplit tout seul chaque mois",
      ja: "Projected は毎月自動で入力される",
      shk: "The Projected filleth itself each month",
    },
    body: [
      {
        en: "The budget (Projected) in the Cash Flow tab need not be retyped each month. A month without changes of its own automatically uses the budget of the last month that was filled in, starting from Nov 2026. Months before the first budget stay empty.",
        id: "Anggaran (Projected) di tab Cash Flow tidak perlu diketik ulang tiap bulan. Bulan tanpa perubahan sendiri otomatis memakai anggaran bulan terakhir yang pernah diisi, mulai dari Nov 2026 ke depan. Bulan sebelum anggaran pertama tetap kosong.",
        fr: "Le budget (Projected) de l'onglet Cash Flow n'a pas à être ressaisi chaque mois. Un mois sans modification propre reprend automatiquement le budget du dernier mois renseigné, à partir de nov. 2026. Les mois précédant le premier budget restent vides.",
        ja: "Cash Flow タブの予算（Projected）は毎月入力し直す必要はない。独自の変更がない月は、2026年11月以降、最後に入力された月の予算が自動的に使われる。最初の予算より前の月は空のままである。",
        shk: "The budget (Projected) in the Cash Flow tab need not be writ anew each month. A month bearing no change of its own doth borrow the budget of the last month that was filled, from Nov 2026 onward. Months before the first budget remain barren.",
      },
      {
        en: "A row carried over from the previous month is marked ↻ beside its number; hover to see where it came from.",
        id: "Baris yang dibawa dari bulan sebelumnya ditandai ↻ di samping nomornya; arahkan kursor untuk melihat asalnya.",
        fr: "Une ligne reprise du mois précédent est marquée ↻ à côté de son numéro ; survolez-la pour voir son origine.",
        ja: "前月から引き継がれた行は、番号の横に ↻ が付く。カーソルを重ねると引き継ぎ元が分かる。",
        shk: "A row borne over from the month prior is marked ↻ beside its number; hold thy cursor upon it to learn whence it came.",
      },
    ],
  },
  {
    title: {
      en: "Changing a figure",
      id: "Mengubah angka",
      fr: "Modifier un chiffre",
      ja: "数値を変更する",
      shk: "Altering a figure",
    },
    body: [
      {
        en: "Changing the Item, Sub-item, date, Q, or P in one month applies to that month AND the months after it, until changed again. Earlier months are not affected.",
        id: "Mengubah Item, Sub-item, tanggal, Q, atau P di satu bulan berlaku untuk bulan itu DAN bulan-bulan sesudahnya, sampai diubah lagi. Bulan-bulan sebelumnya tidak ikut berubah.",
        fr: "Modifier l'Item, le Sous-item, la date, Q ou P d'un mois vaut pour ce mois ET les suivants, jusqu'à une nouvelle modification. Les mois précédents ne changent pas.",
        ja: "ある月で項目・サブ項目・日付・Q・P を変更すると、その月と以降の月に適用され、再度変更するまで続く。それ以前の月は変わらない。",
        shk: "To alter the Item, Sub-item, date, Q, or P in one month holdeth for that month AND all that follow, until it be changed once more. The months gone before are untouched.",
      },
      {
        en: "Example: change Salary from Rp1,534,500 to Rp2,000,000 in January. January onward uses Rp2,000,000; December and earlier stay as they were.",
        id: "Contoh: ubah Gaji dari Rp1.534.500 ke Rp2.000.000 di Januari. Januari dan seterusnya memakai Rp2.000.000; Desember dan sebelumnya tetap.",
        fr: "Exemple : passez le Salaire de Rp1 534 500 à Rp2 000 000 en janvier. Janvier et la suite utilisent Rp2 000 000 ; décembre et avant restent inchangés.",
        ja: "例：1月に給与を Rp1.534.500 から Rp2.000.000 に変更すると、1月以降は Rp2.000.000 となり、12月以前はそのままである。",
        shk: "By example: change Salary from Rp1,534,500 to Rp2,000,000 in January. January and after shall use Rp2,000,000; December and all before remain as they were.",
      },
    ],
  },
  {
    title: {
      en: "Adding a row",
      id: "Menambah baris",
      fr: "Ajouter une ligne",
      ja: "行を追加する",
      shk: "Adding a row",
    },
    body: [
      {
        en: "The + Add row button creates a new row in the month being viewed, which then carries forward into the following months.",
        id: "Tombol + Tambah baris membuat baris baru di bulan yang sedang dilihat, lalu ikut terbawa ke bulan-bulan berikutnya.",
        fr: "Le bouton + Ajouter une ligne crée une nouvelle ligne dans le mois affiché, qui se reporte ensuite sur les mois suivants.",
        ja: "「+ 行を追加」ボタンは、表示中の月に新しい行を作り、その行は以降の月にも引き継がれる。",
        shk: "The + Add row button maketh a new row in the month beheld, which then passeth on into the months to come.",
      },
    ],
  },
  {
    title: {
      en: "Deleting a row",
      id: "Menghapus baris",
      fr: "Supprimer une ligne",
      ja: "行を削除する",
      shk: "Deleting a row",
    },
    body: [
      {
        en: "The × button asks for confirmation: No, or Yes, delete forever. The row disappears from that month onward; earlier months are unchanged.",
        id: "Tombol × meminta konfirmasi: Tidak, atau Ya, hapus selamanya. Baris hilang mulai bulan itu dan seterusnya; bulan-bulan sebelumnya tidak berubah.",
        fr: "Le bouton × demande confirmation : Non, ou Oui, supprimer définitivement. La ligne disparaît à partir de ce mois ; les mois précédents ne changent pas.",
        ja: "× ボタンは確認を求める：「いいえ」または「はい、完全に削除」。その月以降、行は消え、それ以前の月は変わらない。",
        shk: "The × button asketh for confirmation: No, or Yes, delete forever. The row vanisheth from that month onward; earlier months are unchanged.",
      },
      {
        en: "In the following month, the deleted row appears as a dashed box reading \"Deleted last month\". Choose Re-add (the row returns from that month) or Delete too (the reminder goes away and the row stays deleted). The reminder appears only in the month right after the deletion.",
        id: "Di bulan berikutnya, baris yang dihapus muncul sebagai kotak putus-putus bertuliskan \"Dihapus bulan lalu\". Pilih Masukkan lagi (baris kembali mulai bulan itu) atau Hapus juga (pengingat hilang dan baris tetap terhapus). Pengingat hanya muncul di bulan persis sesudah penghapusan.",
        fr: "Le mois suivant, la ligne supprimée apparaît dans un cadre en pointillés indiquant « Supprimée le mois dernier ». Choisissez Réinsérer (la ligne revient à partir de ce mois) ou Supprimer aussi (le rappel disparaît et la ligne reste supprimée). Le rappel n'apparaît que le mois qui suit immédiatement la suppression.",
        ja: "翌月には、削除した行が「先月削除」と書かれた破線の枠で表示される。「再度追加」（その月から行が復活）または「こちらも削除」（通知が消え、行は削除されたまま）を選ぶ。通知は削除の直後の月にだけ表示される。",
        shk: "In the month that followeth, the deleted row appeareth as a dashed box inscribed \"Deleted last month\". Choose Re-add (the row returneth from that month) or Delete too (the reminder departeth and the row stayeth deleted). The reminder showeth itself only in the month straight after the deletion.",
      },
    ],
  },
  {
    title: {
      en: "Due dates",
      id: "Tanggal jatuh tempo",
      fr: "Dates d'échéance",
      ja: "支払期日",
      shk: "Due dates",
    },
    body: [
      {
        en: "Due dates shift to the viewed month with the same day (31 is trimmed to 30 or 28 in shorter months). They can be edited; an edit applies like any other change of figure.",
        id: "Tanggal jatuh tempo ikut bergeser ke bulan yang dilihat dengan hari yang sama (31 dipotong ke 30 atau 28 di bulan yang lebih pendek). Bisa diedit; hasil editnya berlaku seperti perubahan angka biasa.",
        fr: "Les échéances se décalent vers le mois affiché avec le même jour (le 31 est ramené à 30 ou 28 dans les mois plus courts). Elles sont modifiables ; une modification s'applique comme tout autre changement de chiffre.",
        ja: "支払期日は、同じ日付のまま表示中の月へずれる（短い月では 31 日は 30 日または 28 日に切り詰められる）。編集も可能で、編集内容は通常の数値変更と同様に適用される。",
        shk: "Due dates move to the month beheld, keeping the selfsame day (the 31st is pared to the 30th or 28th in shorter months). They may be edited; the edit holdeth as any other change of figure.",
      },
    ],
  },
  {
    title: {
      en: "Actual and Variance",
      id: "Actual dan Variance",
      fr: "Réel et Écart",
      ja: "実績（Actual）と差異（Variance）",
      shk: "Actual and Variance",
    },
    body: [
      {
        en: "Actual is not typed: it is computed automatically from that month's Ledger transactions (Category = Item; Sub-item is looked up in the Description). Variance = Actual − Projected.",
        id: "Actual tidak diketik: dihitung otomatis dari transaksi Buku Kas bulan itu (Kategori = Item; Sub-item dicari di Keterangan). Variance = Actual − Projected.",
        fr: "Le Réel ne se saisit pas : il est calculé automatiquement à partir des transactions du Livre de caisse du mois (Catégorie = Item ; le Sous-item est cherché dans la Description). Écart = Réel − Prévisionnel.",
        ja: "実績（Actual）は入力しない。その月の出納帳の取引から自動計算される（カテゴリ = 項目、サブ項目は摘要から検索）。差異 = 実績 − Projected。",
        shk: "Actual is not writ by hand: it is reckoned of itself from that month's Ledger transactions (Category = Item; the Sub-item is sought in the Description). Variance = Actual − Projected.",
      },
      {
        en: "An expense with a positive Variance went over budget (red); income with a positive Variance beat its target (good).",
        id: "Pengeluaran dengan Variance positif berarti melebihi anggaran (merah); pemasukan dengan Variance positif berarti melebihi target (baik).",
        fr: "Une dépense à écart positif a dépassé le budget (rouge) ; un revenu à écart positif a dépassé son objectif (bien).",
        ja: "差異がプラスの支出は予算超過（赤）、差異がプラスの収入は目標超過（良好）を意味する。",
        shk: "An expense with a positive Variance hath outrun the budget (red); an income with a positive Variance hath surpassed its mark (well done).",
      },
      {
        en: "Consumptive purchases on credit count under their category in the purchase month; instalment interest and penalties count under the Item “Biaya utang”. Add a budget line with that Item if you want to plan for them.",
        id: "Belanja konsumtif dengan utang masuk ke kategorinya di bulan belanja; bunga dan denda cicilan masuk ke Item “Biaya utang”. Tambahkan baris anggaran dengan Item itu bila ingin merencanakannya.",
        fr: "Les achats de consommation à crédit comptent dans leur catégorie le mois de l’achat ; intérêts et pénalités d’échéance comptent sous l’Item « Biaya utang ». Ajoutez une ligne budgétaire avec cet Item pour les prévoir.",
        ja: "借入による消費的購入は購入月にそのカテゴリで計上され、返済の利息と延滞金は項目「Biaya utang」で計上される。計画したい場合は、その項目の予算行を追加すること。",
        shk: "Spent purchases upon credit count under their category in the month of purchase; the interest and penalties of instalments count under the Item “Biaya utang”. Add a budget line of that Item if thou wouldst plan for them.",
      },
    ],
  },
  {
    title: {
      en: "Buying on credit and paying debts",
      id: "Belanja dengan utang dan bayar utang",
      fr: "Achat à crédit et remboursement",
      ja: "借入による購入と返済",
      shk: "Buying upon credit and paying debts",
    },
    body: [
      {
        en: "“Buy on credit” records a purchase paid by a bank or paylater. It makes its own debt item in Wealth (Bank → Debts, others → Paylater) and never moves cash. Consumptive: the principal is an expense on the purchase date. Productive: the principal becomes a linked asset instead, and is not an expense.",
        id: "“Belanja dengan utang” mencatat pembelian yang dibayar bank atau paylater. Setiap pembelian membuat pos utang sendiri di Wealth (Bank → Utang, lainnya → Paylater) dan tidak pernah mengubah kas. Konsumtif: pokok menjadi pengeluaran pada tanggal belanja. Produktif: pokok menjadi aset tertaut, bukan pengeluaran.",
        fr: "« Achat à crédit » enregistre un achat payé par une banque ou un paiement différé. Il crée sa propre dette dans Wealth (Banque → Dettes, autres → Paylater) et ne touche jamais la trésorerie. Consommation : le principal est une dépense à la date d’achat. Productif : il devient un actif lié, pas une dépense.",
        ja: "「借入で購入」は銀行や後払いで支払った購入を記録する。購入ごとに Wealth に専用の借入項目を作り（銀行 → 借入、その他 → 後払い）、現金は動かない。消費的：元本は購入日の支出になる。生産的：元本は紐づく資産となり、支出にはならない。",
        shk: "“Buy upon credit” setteth down a purchase paid by a bank or paylater. Each maketh its own debt in Wealth (Bank → Debts, others → Paylater) and never stirreth thy purse. Spent: the principal is an outlay on the day of purchase. Productive: it becometh a linked holding, no outlay.",
      },
      {
        en: "“Pay debt” fills the next instalment’s principal and interest from the schedule (both editable), plus an optional penalty/admin fee. Cash falls by the total; only the principal lowers the debt; interest and penalty are an expense (“Biaya utang”). The principal is never counted as an expense twice.",
        id: "“Bayar utang” mengisi pokok dan bunga cicilan berikutnya dari jadwal (keduanya bisa diedit), ditambah Denda/biaya admin opsional. Kas berkurang sebesar total; hanya pokok yang mengurangi utang; bunga dan denda menjadi pengeluaran (“Biaya utang”). Pokok tidak pernah dihitung sebagai pengeluaran dua kali.",
        fr: "« Rembourser » remplit le principal et les intérêts de la prochaine échéance d’après l’échéancier (modifiables), plus une pénalité/frais facultatifs. La trésorerie baisse du total ; seul le principal réduit la dette ; intérêts et pénalité sont une dépense (« Biaya utang »). Le principal n’est jamais compté deux fois.",
        ja: "「返済」は予定表から次回の元本と利息を自動入力し（どちらも編集可）、任意で延滞金・手数料を加える。現金は合計額だけ減り、借入を減らすのは元本だけで、利息と延滞金は支出（「Biaya utang」）となる。元本が二重に支出として数えられることはない。",
        shk: "“Pay a debt” filleth the next instalment’s principal and interest from the schedule (both may be amended), with a penalty or fee if need be. Thy purse falleth by the whole; the principal alone lesseneth the debt; interest and penalty are an outlay (“Biaya utang”). The principal is never counted twice.",
      },
      {
        en: "In the Journal, “Edit” on a purchase changes its classification, source, category and description. Once an instalment is paid, principal, instalment, tenor and first instalment date are locked. A purchase with paid instalments cannot be deleted; deleting a payment is allowed and the remaining debt, instalment count and next due date recompute.",
        id: "Di Jurnal, tombol “Ubah” pada pembelian mengganti klasifikasi, sumber, kategori, dan keterangan. Setelah ada cicilan dibayar, pokok, cicilan, tenor, dan tanggal cicilan pertama dikunci. Pembelian yang sudah dicicil tidak bisa dihapus; menghapus pembayaran boleh, dan sisa utang, cicilan ke-x, serta jatuh tempo berikutnya dihitung ulang.",
        fr: "Dans le Journal, « Modifier » sur un achat change sa classification, sa source, sa catégorie et sa description. Dès qu’une échéance est payée, principal, mensualité, durée et date de première échéance sont verrouillés. Un achat déjà remboursé en partie ne peut être supprimé ; supprimer un paiement est permis et le reste dû, le numéro d’échéance et la prochaine date se recalculent.",
        ja: "仕訳帳で購入の「編集」を押すと、区分・借入元・カテゴリ・備考を変更できる。返済が一度でもあれば、元本・返済額・期間・初回返済日は固定される。返済済みの購入は削除できないが、返済の削除はでき、残高・返済回・次回期日は再計算される。",
        shk: "In the Journal, “Amend” upon a purchase changeth its kind, source, category and description. Once an instalment is paid, principal, instalment, term and first day are locked. A purchase with instalments paid may not be struck; a payment may be, and the debt remaining, the count and the next day due are reckoned anew.",
      },
    ],
  },
];

export default function FinanceGuidePage() {
  usePageTitle("Finance Guide");
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <p className="kicker"><L v={UI.kicker} /></p>
      <h1 className="type-page-title font-display"><L v={UI.title} /></h1>
      <p className="mt-2 text-sm italic text-umber"><L v={UI.note} /></p>
      {SECTIONS.map((s, si) => (
        <section key={si} className="mt-8">
          <h2 className="type-title-md font-display border-b border-ink pb-1"><L v={s.title} /></h2>
          {s.body.map((p, i) => (
            <p key={i} className="mt-3 leading-relaxed"><L v={p} /></p>
          ))}
        </section>
      ))}
      <p className="mt-10">
        <Link to="/finance#cashflow" className="text-btn"><L v={UI.back} /></Link>
      </p>
    </div>
  );
}
