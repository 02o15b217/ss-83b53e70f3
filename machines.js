// 機種データ定義
//
// counters: 設定推測の計算に使うカウンター
//   type 'perGame' … 1ゲームあたりの確率（総ゲーム数を分母にする）。probs は設定ごとの確率
//   type 'ratio'   … 試行回数に対する当選率。probs は設定ごとの当選率
//   probs がなく reference だけのカウンターは、記録と目安表示のみで計算には使わない
// hints: 設定示唆演出
//   allow       … 出現した時点で残る設定（設定○以上・設定○濃厚など）。計算に使う
//   weak        … 強弱のみの示唆。数値がないため計算には使わず、回数の記録のみ
//   rates       … （任意）設定ごとの出現率。あれば、出た回数ぶん尤度として計算に使う（weak の示唆に付ける）
//   unverified  … 前作準拠など未確定の示唆。設定で「計算に含める」をONにしたときだけ使う

const MACHINES = [
  {
    id: 'valvrave2',
    name: 'L革命機ヴァルヴレイヴ2',
    settings: [1, 2, 4, 5, 6],
    payout: { 1: 97.7, 2: 99.3, 4: 104.7, 5: 110.8, 6: 114.9 },
    pages: ['setting', 'cycle'],
    // モード・周期の推測用データ（cycle.js が使う。数値は%で、計算時に合計を1にそろえる）
    cycle: {
      modes: ['A', 'B', 'C', 'H'],
      labels: { A: '通常A', B: '通常B', C: '通常C', H: '天国' },
      resetCap: 3,
      // 設定変更後・革命ボーナス後・AT後のモード
      prior: {
        start: { A: 69, B: 25, C: 5, H: 1 },
        // CZ失敗後・決戦ボーナス後：前回モード別の移行先
        afterFail: {
          A: { A: 66, B: 29, C: 4, H: 1 },
          B: { A: 0, B: 66, C: 32, H: 2 },
          C: { A: 0, B: 0, C: 57, H: 43 },
          H: { A: 66, B: 31, C: 2, H: 1 },
        },
      },
      // 天井周期の振り分け（添字0が第1周期）
      ceiling: {
        A: [14, 29, 4, 15, 13, 23],
        B: [5, 13, 82],
        C: [11, 18, 14, 12, 45],
        H: [100],
      },
      // 1周期目の規定pt
      firstPt: {
        A: { 100: 5, 200: 95 },
        B: { 100: 5, 200: 95 },
        C: { 100: 10, 200: 90 },
        H: { 100: 5, 200: 95 },
      },
      // 示唆（出たものを記録する）。effects を持つものは計算に使う。
      //   mode   … 指定したモードのいずれかである確率 p（資料の「約○%が通常B以上」）
      //   cycles … 「○周期以内のCZ当選率」の累積（天井周期の確率として扱う近似）
      //   near   … 「当該 or 次周期のCZ当選率」p（いまの周期と次の周期＝2周期以内）
      // effects が無いもの（資料に確率の数値がない「期待大」「濃厚」など）は記録のみで、計算に使わない
      hints: [
        {
          group: '電脳ゾーン後のボイス',
          items: [
            { id: 'dv_default', label: '「今の僕たちにはこれが精一杯です」（ハルト）', desc: 'デフォルト（計算外）' },
            { id: 'dv_elf', label: '「お前にしては適切な判断だ」（エルエルフ）', desc: '通常B以上 約50%', effects: [{ kind: 'mode', set: ['B', 'C', 'H'], p: 0.5 }] },
            { id: 'dv_haruto', label: '「僕は化け物なんかじゃない！」（ハルト）', desc: '通常B以上 約80%', effects: [{ kind: 'mode', set: ['B', 'C', 'H'], p: 0.8 }] },
            { id: 'dv_shoko', label: '「ナーーイス」（ショーコ）', desc: '当該or次周期のCZ 約66%', effects: [{ kind: 'near', span: 2, p: 0.66 }] },
            { id: 'dv_marie', label: '「自分で自分がわからない」（マリエ）', desc: '当該or次周期のCZ濃厚', effects: [{ kind: 'near', span: 2, p: 1 }] },
          ],
        },
        {
          group: 'アイキャッチ',
          items: [
            { id: 'eye_black', label: '黒背景', desc: 'デフォルト（計算外）' },
            { id: 'eye_red', label: '赤背景', desc: '2周期以内のCZ期待大（数値なしのため計算外）' },
            { id: 'eye_white', label: '白背景', desc: '通常B以上 約80%', effects: [{ kind: 'mode', set: ['B', 'C', 'H'], p: 0.8 }] },
            { id: 'eye_pino', label: 'ピノのシルエット', desc: '当該or次周期のCZ 約66%', effects: [{ kind: 'near', span: 2, p: 0.66 }] },
            {
              id: 'eye_white_pino',
              label: '白背景＋ピノのシルエット',
              desc: '通常B以上 約80% ＋ 当該or次周期のCZ 約80%',
              effects: [
                { kind: 'mode', set: ['B', 'C', 'H'], p: 0.8 },
                { kind: 'near', span: 2, p: 0.8 },
              ],
            },
            { id: 'eye_vv', label: 'ヴァルヴレイヴのシルエット', desc: '革命ボーナス＆マリエ覚醒（モード・周期には使わない）' },
          ],
        },
        {
          group: 'サブモニター',
          items: [
            { id: 'sub_vv3', label: 'ヴァルヴレイヴ3号機', desc: '2周期以内のCZ 約50%、3周期以内 約80%', effects: [{ kind: 'cycles', cum: { 2: 0.5, 3: 0.8 } }] },
            { id: 'sub_hinowa', label: 'PFネーム 火ノ輪', desc: '通常B以上 約50%', effects: [{ kind: 'mode', set: ['B', 'C', 'H'], p: 0.5 }] },
            { id: 'sub_vv5', label: 'ヴァルヴレイヴ5号機', desc: '5周期以内のCZ期待大（数値なしのため計算外）' },
            { id: 'sub_hibito', label: 'PFネーム 火人', desc: '2周期以内のCZ期待大（数値なしのため計算外）' },
            { id: 'sub_hiasobi', label: 'PFネーム 火遊', desc: '通常B以上濃厚', effects: [{ kind: 'mode', set: ['B', 'C', 'H'], p: 1 }] },
            { id: 'sub_marie', label: '搭乗者 野火マリエ', desc: '革命ボーナス＆マリエ覚醒（モード・周期には使わない）' },
          ],
        },
      ],
      // 2周期目以降の規定pt（前周期が500pt以下 = low、600pt = high）。天国は2周期目に進まない
      nextPt: {
        low: {
          A: { 100: 25, 200: 23, 300: 5, 400: 28, 500: 4, 600: 15 },
          B: { 100: 29, 200: 13, 300: 16, 400: 12, 500: 14, 600: 16 },
          C: { 100: 35, 200: 44, 300: 3, 400: 18 },
        },
        high: {
          A: { 100: 16, 200: 31, 300: 6, 400: 47 },
          B: { 100: 20, 200: 32, 300: 31, 400: 17 },
          C: { 100: 38, 200: 39, 300: 3, 400: 20 },
        },
      },
    },
    notes: [
      '設定3は存在しません（設定1・2・4・5・6）。',
      '小役確率は全設定共通のため、カウント対象にしていません。',
      '初当たり合算の設定差は非常に小さいため、示唆演出の比重が大きくなります。',
    ],
    counters: [
      {
        id: 'first',
        type: 'perGame',
        label: '初当たり（合算）',
        note: '革命ボーナス・決戦ボーナス・革命ラッシュ直撃・超革命ラッシュ直撃の合算',
        probs: { 1: 1 / 476, 2: 1 / 473, 4: 1 / 464, 5: 1 / 459, 6: 1 / 456 },
      },
      {
        id: 'barAT',
        type: 'ratio',
        label: 'BAR揃い時のAT直撃',
        trialLabel: 'BAR揃い',
        hitLabel: 'AT直撃',
        note: 'BAR揃い（BARズレ目は含まない）からのAT直撃当選率（約値）',
        probs: { 1: 0.03, 2: 0.04, 4: 0.05, 5: 0.06, 6: 0.07 },
      },
      {
        id: 'harakiriDrive',
        type: 'ratio',
        label: 'ハラキリドライブ（10連以降）',
        trialLabel: '10連以降のハラキリ成功',
        hitLabel: 'ドライブ発生',
        reference: '設定1：約5〜7%（15〜20連に1回）／高設定：約13〜17%（6〜8連に1回）',
        note: '10連以降のドライブ発生率が1/3に近いほど設定6、1/6で設定4。設定1・2・5は傾斜をつけた仮置きの値です（実測値ではありません）',
        probs: { 1: 0.1, 2: 0.122, 4: 1 / 6, 5: 0.25, 6: 1 / 3 },
      },
    ],
    hints: [
      {
        group: 'CZ・ボーナス終了画面',
        items: [
          // 基本パターン（白枠）。出現率は「1 − 他の画面の合計」（設定1：74%、設定2：65%、設定4〜6：60%）
          { id: 'end_white', label: '白枠（コックピット・基本）', weak: '基本パターン', rates: { 1: 0.74, 2: 0.65, 4: 0.6, 5: 0.6, 6: 0.6 } },
          { id: 'end_blue_raizo', label: '青枠（ライゾウ達）', weak: '奇数かつ高設定示唆（弱）', rates: { 1: 0.08, 2: 0.05, 4: 0.05, 5: 0.1, 6: 0.05 } },
          { id: 'end_blue_saki', label: '青枠（サキ）', weak: '偶数設定示唆', rates: { 1: 0.08, 2: 0.1, 4: 0.1, 5: 0.05, 6: 0.1 } },
          { id: 'end_red_cockpit', label: '赤枠（コックピット）', weak: '高設定示唆（弱）', rates: { 1: 0.07, 2: 0.07, 4: 0.09, 5: 0.09, 6: 0.09 } },
          { id: 'end_red_dorssia', label: '赤枠（ドルシア軍4人）', weak: '高設定示唆（強）', rates: { 1: 0.03, 2: 0.03, 4: 0.06, 5: 0.06, 6: 0.06 } },
          { id: 'end_purple', label: '紫枠（ショーコ＆サキ）', allow: [2, 4, 5, 6], rates: { 2: 0.1, 4: 0.08, 5: 0.08, 6: 0.07 } },
          { id: 'end_silver', label: '銀枠（ピノ＆プルー）', allow: [4, 5, 6], rates: { 4: 0.02, 5: 0.02, 6: 0.02 } },
          { id: 'end_gold', label: '金枠（集合画面）', allow: [6], rates: { 6: 0.01 } },
        ],
      },
      {
        group: 'ラウンド開始画面',
        items: [
          { id: 'round_marie', label: 'マリエ（水着）', weak: '高設定示唆（弱）', rates: { 1: 0.05, 2: 0.05, 4: 0.09, 5: 0.09, 6: 0.09 } },
          // 設定1・2は「1%未満」、設定4〜6は「約1%」とされているため、0.5%と1%で仮置き
          { id: 'round_rune', label: 'ルーン漏れ1号機', weak: '高設定示唆（強）', rates: { 1: 0.005, 2: 0.005, 4: 0.01, 5: 0.01, 6: 0.01 } },
          { id: 'round_saki200', label: '200年後のサキ', allow: [4, 5, 6] },
          { id: 'round_liese', label: 'リーゼロッテ', allow: [6] },
        ],
      },
      {
        group: 'AT上乗せG数',
        items: [
          { id: 'at_22', label: '+22G', allow: [2, 4, 5, 6] },
          { id: 'at_44', label: '+44G', allow: [4, 5, 6] },
          { id: 'at_66', label: '+66G', allow: [6] },
        ],
      },
      {
        group: 'マギウスマークの個数',
        items: [
          { id: 'magius_4', label: '4個', allow: [4, 5, 6], note: '天国濃厚' },
          { id: 'magius_5', label: '5個', allow: [5, 6], note: '天国濃厚' },
          { id: 'magius_6', label: '6個', allow: [6], note: '天国濃厚' },
        ],
      },
      {
        group: 'その他',
        items: [
          { id: 'at_end_display', label: '（上位）AT終了画面：ディスプレイあり', allow: [6] },
          { id: 'harakiri_yumeyume', label: 'ハラキリチャレンジ：夢夢ちゃんピース', allow: [4, 5, 6] },
          { id: 'submon_unmanned', label: 'サブモニター：バッフェ（無人）', weak: '奇数設定示唆', rates: { 1: 0.55, 2: 0.45, 4: 0.45, 5: 0.55, 6: 0.45 } },
          { id: 'submon_manned', label: 'サブモニター：バッフェ（有人）', weak: '偶数設定示唆', rates: { 1: 0.45, 2: 0.55, 4: 0.55, 5: 0.45, 6: 0.55 } },
        ],
      },
      {
        group: '獲得枚数表示',
        items: [
          { id: 'coin_456', label: '456枚OVER', allow: [4, 5, 6] },
          { id: 'coin_555', label: '555枚OVER', allow: [5, 6] },
          { id: 'coin_666', label: '666枚OVER', allow: [6] },
        ],
      },
    ],
  },
  {
    id: 'otome5',
    name: 'L戦国乙女5 業火を穿つ宿焔の双刃',
    settings: [1, 2, 3, 4, 5, 6],
    payout: null,
    notes: [
      '設定別の機械割は未確認のため表示していません（97.9%〜114.9%）。',
      '乙女アタックは、巫女ポイント0pt到達時の抽選を数えます。乙女ストラップ「カンスケ」滞在中は当選率が優遇されるため、数えないでください。',
    ],
    counters: [
      {
        id: 'at',
        type: 'perGame',
        label: 'AT初当たり',
        probs: { 1: 1 / 359.5, 2: 1 / 350.8, 3: 1 / 332.5, 4: 1 / 302.8, 5: 1 / 281.0, 6: 1 / 262.9 },
      },
      {
        id: 'otomeBonus',
        type: 'perGame',
        label: '戦国乙女ボーナス',
        probs: { 1: 1 / 21206.7, 2: 1 / 15648.9, 3: 1 / 13143.5, 4: 1 / 8143.4, 5: 1 / 6427.6, 6: 1 / 5502.7 },
      },
      {
        id: 'otomeAttack',
        type: 'ratio',
        label: '乙女アタック当選率',
        trialLabel: '巫女pt 0到達',
        hitLabel: '乙女アタック',
        note: 'カンスケ滞在中は除く',
        probs: { 1: 0.203, 2: 0.214, 3: 0.232, 4: 0.247, 5: 0.252, 6: 0.257 },
      },
    ],
    hints: [
      {
        group: 'ボーナス終了画面（スタンプ）',
        items: [
          { id: 'stamp_ka', label: '可', allow: [2, 3, 4, 5, 6] },
          { id: 'stamp_kichi', label: '吉', allow: [3, 4, 5, 6] },
          { id: 'stamp_ryo', label: '良', allow: [4, 5, 6] },
          { id: 'stamp_yu', label: '優', allow: [5, 6] },
          { id: 'stamp_kyoku', label: '極', allow: [6] },
        ],
      },
      {
        group: '獲得枚数表示（前作準拠）',
        items: [
          { id: 'coin_222', label: '222枚OVER', allow: [2, 3, 4, 5, 6], unverified: true },
          { id: 'coin_333', label: '333枚OVER', allow: [3, 4, 5, 6], unverified: true },
          { id: 'coin_444', label: '444枚OVER', allow: [4, 5, 6], unverified: true },
          { id: 'coin_555', label: '555枚OVER', allow: [5, 6], unverified: true },
          { id: 'coin_666', label: '666枚OVER', allow: [6], unverified: true },
        ],
      },
      {
        group: '打-WIN LITE 隠れ凪セリフ（前作準拠）',
        items: [
          { id: 'nagi_blue', label: '青', allow: [2, 3, 4, 5, 6], unverified: true },
          { id: 'nagi_green', label: '緑', allow: [3, 4, 5, 6], unverified: true },
          { id: 'nagi_red', label: '赤', allow: [4, 5, 6], unverified: true },
          { id: 'nagi_silver', label: '銀', allow: [5, 6], unverified: true },
          { id: 'nagi_gold', label: '金', allow: [6], unverified: true },
        ],
      },
      {
        group: 'その他（前作準拠）',
        items: [{ id: 'haruruna', label: 'ハルルナPUSH', allow: [4, 5, 6], unverified: true }],
      },
    ],
  },
  {
    id: 'kabaneri_unato',
    name: 'スマスロ 甲鉄城のカバネリ 海門決戦',
    settings: [1, 2, 3, 4, 5, 6],
    payout: { 1: 97.5, 2: 98.5, 3: 100.8, 4: 106.0, 5: 111.0, 6: 114.9 },
    notes: [
      'ST確率は初当りと重複するため計算に使っていません。',
      'ボーナス中キャラ紹介の男性・女性は設定ごとの振り分けがありますが、消化G数で変わるため記録のみにしています。',
      'チャンス目確率は全設定共通です。',
      '単独チャンス目の発光は、設定1と設定6の少数の実戦値だけが根拠です。設定2〜5は、設定1から設定6まで等間隔で増えると仮定した値で補っています。精度が低いため、他の判別要素の補助として見てください。',
    ],
    counters: [
      {
        id: 'first',
        type: 'perGame',
        label: '初当り（ボーナス）',
        probs: { 1: 1 / 254.2, 2: 1 / 242.3, 3: 1 / 239.6, 4: 1 / 214.0, 5: 1 / 203.2, 6: 1 / 195.1 },
      },
      {
        id: 'lowerBell',
        type: 'perGame',
        label: '下段ベル',
        probs: { 1: 1 / 121.1, 2: 1 / 114.4, 3: 1 / 112.8, 4: 1 / 106.2, 5: 1 / 104.2, 6: 1 / 99.1 },
      },
      {
        id: 'singleChanceLight',
        type: 'ratio',
        label: '単独チャンス目の発光',
        trialLabel: '単独チャンス目',
        hitLabel: '発光',
        note: 'カバネリ高確中・発光中のチャンス目は数えない。少数の実戦値をもとにした目安',
        // 実戦値（設定1: 7/58、設定6: 16/75）を、2つの合計の平均17.3%（23/133）へ
        // 20回分の重みで寄せた値（設定1: 13.4%、設定6: 20.5%）。
        // サンプルが少ない設定5は除き、設定2〜5は設定1から設定6まで等間隔で増える値で補っている
        probs: { 1: 0.134, 2: 0.148, 3: 0.162, 4: 0.177, 5: 0.191, 6: 0.205 },
      },
    ],
    hints: [
      {
        group: 'ST終了画面 サミートロフィー',
        items: [
          { id: 'trophy_bronze', label: '銅', allow: [2, 3, 4, 5, 6] },
          { id: 'trophy_silver', label: '銀', allow: [3, 4, 5, 6], unverified: true, note: 'サミー従来機準拠' },
          { id: 'trophy_gold', label: '金', allow: [4, 5, 6], unverified: true, note: 'サミー従来機準拠' },
          { id: 'trophy_kirin', label: 'キリン柄', allow: [5, 6], unverified: true, note: 'サミー従来機準拠' },
          { id: 'trophy_rainbow', label: '虹', allow: [6] },
        ],
      },
      {
        group: 'ボーナス中キャラ紹介',
        items: [
          { id: 'intro_female', label: '女性キャラ', weak: '設定2・4・6示唆' },
          { id: 'intro_male', label: '男性キャラ', weak: '設定3・5示唆' },
          { id: 'intro_biba', label: '美馬', allow: [4, 5, 6] },
        ],
      },
      {
        group: 'カバネリボーナス中キャラボイス',
        items: [
          { id: 'voice_female', label: '女性キャラ', weak: '設定2・4・6示唆' },
          { id: 'voice_male', label: '男性キャラ（景之以外）', weak: '設定3・5示唆' },
          { id: 'voice_kageyuki1', label: '景之「なぜ言わなかった、私をヒトだと！」', weak: '高設定示唆（弱）' },
          { id: 'voice_kageyuki2', label: '景之「私は…ヒトか、カバネか！？」', weak: '高設定示唆（中）' },
          { id: 'voice_kageyuki3', label: '景之「今年は最後かな」', weak: '高設定示唆（強）' },
          { id: 'voice_mumei', label: '無名「やっぱりこの台…普通じゃないね」', allow: [2, 3, 4, 5, 6] },
        ],
      },
      {
        group: 'カバネリアタック 無名上乗せ表示',
        items: [
          { id: 'mumei_44', label: '44', allow: [4, 5, 6] },
          { id: 'mumei_55', label: '55', allow: [5, 6] },
          { id: 'mumei_66', label: '66', allow: [6] },
          { id: 'mumei_77', label: '77', allow: [6] },
        ],
      },
      {
        group: '獲得枚数表示',
        items: [
          { id: 'coin_456', label: '456枚OVER', allow: [4, 5, 6] },
          { id: 'coin_666', label: '666枚OVER', allow: [6] },
        ],
      },
    ],
  },
  {
    id: 'lycoreco',
    name: 'スマスロ リコリス・リコイル',
    settings: [1, 2, 3, 4, 5, 6],
    payout: { 1: 97.9, 2: 98.9, 3: 101.3, 4: 106.1, 5: 110.4, 6: 114.6 },
    notes: [
      'CZとATは一部重複して当選するため、両方数えると結果がやや強めに出ます。',
      '共通ベル（右下がりベル）は通常時に数えてください。',
      'エピソードボーナスの示唆は、1回目で選択された場合のみ有効です。',
    ],
    counters: [
      {
        id: 'cz',
        type: 'perGame',
        label: 'CZ',
        probs: { 1: 1 / 198.7, 2: 1 / 196.9, 3: 1 / 191.3, 4: 1 / 183.3, 5: 1 / 175.9, 6: 1 / 169.4 },
      },
      {
        id: 'at',
        type: 'perGame',
        label: 'AT（リコリスラッシュ）',
        probs: { 1: 1 / 328.8, 2: 1 / 323.4, 3: 1 / 312.1, 4: 1 / 288.3, 5: 1 / 271.6, 6: 1 / 256.7 },
      },
      {
        id: 'bell',
        type: 'perGame',
        label: '共通ベル（右下がり）',
        probs: { 1: 1 / 95.8, 2: 1 / 95.8, 3: 1 / 95.8, 4: 1 / 87.6, 5: 1 / 83.2, 6: 1 / 79.1 },
      },
      {
        id: 'cz400',
        type: 'ratio',
        label: '400G到達時のCZ当選',
        trialLabel: '400G到達',
        hitLabel: 'CZ当選',
        probs: { 1: 0.109, 2: 0.117, 3: 0.145, 4: 0.168, 5: 0.195, 6: 0.254 },
      },
    ],
    hints: [
      {
        group: 'AT・上位AT終了画面',
        items: [
          { id: 'end_takina_casual', label: 'たきな私服（千束ラッシュ終了時）', allow: [4, 5, 6] },
          { id: 'end_chisato_casual', label: '千束私服（たきなラッシュ終了時）', allow: [4, 5, 6] },
          { id: 'end_dresscode', label: 'たきな＆千束ドレスコード', weak: '高設定示唆（強）' },
          { id: 'end_oshiage', label: '押上の風景', allow: [2, 3, 4, 5, 6] },
          { id: 'end_robota', label: 'ロボ太', allow: [4, 5, 6] },
          { id: 'end_hawaii', label: 'ハワイ（千束＆たきな＆クルミ）', allow: [6] },
        ],
      },
      {
        group: 'サミートロフィー',
        items: [
          { id: 'trophy_bronze', label: '銅', allow: [2, 3, 4, 5, 6] },
          { id: 'trophy_silver', label: '銀', allow: [3, 4, 5, 6] },
          { id: 'trophy_gold', label: '金', allow: [4, 5, 6] },
          { id: 'trophy_kirin', label: 'キリン柄', allow: [5, 6] },
          { id: 'trophy_rainbow', label: '虹', allow: [6] },
        ],
      },
      {
        group: 'プロローグ・エピソードボーナス',
        items: [
          { id: 'prologue_repay', label: 'プロローグ：Repay evil with evil', weak: '高設定示唆（弱）' },
          { id: 'prologue_time2', label: 'プロローグ：Time will tell②', weak: '高設定示唆（強）' },
          { id: 'ep_opposites', label: 'EP：Opposites attract', weak: '高設定示唆（弱）' },
          { id: 'ep_lycoreco', label: 'EP：Recoil of Lycoris -side リコリコ-', weak: '高設定示唆（弱）' },
        ],
      },
      {
        group: '筐体上部ランプ（レア小役時）',
        items: [
          { id: 'lamp_green', label: '緑', weak: '高設定示唆（弱）' },
          { id: 'lamp_red', label: '赤', weak: '高設定示唆（強）' },
        ],
      },
    ],
  },
  {
    id: 'sao2',
    name: 'スロット ソードアート・オンラインⅡ',
    settings: [1, 2, 3, 4, 5, 6],
    payout: { 1: 97.6, 2: 98.8, 3: 100.2, 4: 105.3, 5: 110.4, 6: 114.9 },
    notes: [
      'CZ・AT確率は偶数設定が優遇されています（設定4＞設定5）。',
      'CZとATは一部重複して当選するため、両方数えると結果がやや強めに出ます。',
      'スイカ・強チェリーからの当選率は内部状態（通常・高確）で変わるため、計算に使っていません。',
    ],
    counters: [
      {
        id: 'cz',
        type: 'perGame',
        label: 'CZ',
        probs: { 1: 1 / 238.4, 2: 1 / 232.3, 3: 1 / 232.7, 4: 1 / 218.9, 5: 1 / 225.2, 6: 1 / 191.7 },
      },
      {
        id: 'at',
        type: 'perGame',
        label: 'AT',
        probs: { 1: 1 / 386.2, 2: 1 / 364.3, 3: 1 / 368.1, 4: 1 / 326.8, 5: 1 / 340.6, 6: 1 / 269.6 },
      },
      {
        id: 'strongChanceB',
        type: 'perGame',
        label: '強チャンス目B',
        probs: { 1: 1 / 1057.0, 2: 1 / 993.0, 3: 1 / 936.2, 4: 1 / 885.6, 5: 1 / 840.2, 6: 1 / 799.2 },
      },
      {
        id: 'theEnd',
        type: 'perGame',
        label: '確定CZ（THE END状態）',
        note: 'CZ突入時からTHE END状態のもの。CZ中の途中昇格は含まない',
        probs: { 1: 1 / 20177.5, 2: 1 / 17579.1, 3: 1 / 17586.3, 4: 1 / 13784.5, 5: 1 / 11459.0, 6: 1 / 7077.2 },
      },
      {
        id: 'atStage',
        type: 'ratio',
        label: 'AT初当たり時のステージ',
        trialLabel: 'AT初当たり',
        hitLabel: 'バギー',
        note: '奇数設定は荒野60%、偶数設定はバギー60%（50G以内の引き戻しを含む）',
        probs: { 1: 0.4, 2: 0.6, 3: 0.4, 4: 0.6, 5: 0.4, 6: 0.6 },
      },
      {
        id: 'czItem',
        type: 'ratio',
        label: 'CZ失敗時のアイテム獲得',
        trialLabel: 'CZ失敗',
        hitLabel: 'アイテム獲得',
        probs: { 1: 0.203, 2: 0.211, 3: 0.219, 4: 0.227, 5: 0.25, 6: 0.301 },
      },
      {
        id: 'setContinue',
        type: 'ratio',
        label: 'AT終了時のセット継続',
        trialLabel: '残り0枚',
        hitLabel: '継続',
        probs: { 1: 0.06, 2: 0.065, 3: 0.066, 4: 0.077, 5: 0.113, 6: 0.131 },
      },
    ],
    hints: [
      {
        group: 'AT終了画面',
        items: [
          { id: 'end_uniform', label: '制服', weak: '奇数設定示唆' },
          { id: 'end_sofa', label: 'ソファー', weak: '偶数設定示唆' },
          { id: 'end_komorebi', label: '木漏れ日', weak: '高設定示唆' },
          { id: 'end_matsuri', label: '夏祭り', weak: '高設定示唆（強）' },
          { id: 'end_childhood', label: '幼少期', weak: '設定5以上示唆' },
          { id: 'end_shirt', label: 'ワイシャツ', allow: [2, 3, 4, 5, 6] },
          { id: 'end_bath', label: 'お風呂', allow: [3, 4, 5, 6] },
          { id: 'end_swimsuit', label: '水着', allow: [4, 5, 6] },
          { id: 'end_pajama', label: 'パジャマ', allow: [6] },
        ],
      },
      {
        group: 'ミニキャラ（エンディング中）',
        items: [
          { id: 'ed_sinon', label: 'シノン', weak: '偶数設定示唆' },
          { id: 'ed_kirito', label: 'キリト', weak: '奇数設定示唆' },
          { id: 'ed_silica', label: 'シリカ', weak: '偶数設定示唆（強）' },
          { id: 'ed_liz', label: 'リズベット', weak: '奇数設定示唆（強）' },
          { id: 'ed_musketeer', label: '銃士X', weak: '高設定示唆' },
          { id: 'ed_asuna', label: 'アスナ', weak: '高設定示唆（強）' },
          { id: 'ed_shino', label: '詩乃', allow: [4, 5, 6] },
          { id: 'ed_sinon_kirito', label: 'シノン＆キリト', allow: [6] },
        ],
      },
      {
        group: 'ミニキャラ（マザーズ・ロザリオ中）',
        items: [
          { id: 'mr_yuuki', label: 'ユウキ', weak: '偶数設定示唆' },
          { id: 'mr_kirito', label: 'キリト', weak: '奇数設定示唆' },
          { id: 'mr_silica', label: 'シリカ', weak: '偶数設定示唆（強）' },
          { id: 'mr_liz', label: 'リズベット', weak: '奇数設定示唆（強）' },
          { id: 'mr_leafa', label: 'リーファ', weak: '高設定示唆' },
          { id: 'mr_asuna', label: 'アスナ', weak: '高設定示唆（強）' },
          { id: 'mr_yui', label: 'ユイ', allow: [4, 5, 6] },
          { id: 'mr_asuna_yuuki', label: 'アスナ＆ユウキ', allow: [6] },
        ],
      },
      {
        group: 'コパンダトロフィー',
        items: [
          { id: 'copanda_bronze', label: '銅', allow: [2, 3, 4, 5, 6] },
          { id: 'copanda_silver', label: '銀', allow: [3, 4, 5, 6] },
          { id: 'copanda_gold', label: '金', allow: [4, 5, 6] },
          { id: 'copanda_inazuma', label: 'イナズマ', allow: [5, 6] },
          { id: 'copanda_rainbow', label: '虹', allow: [6] },
        ],
      },
    ],
  },
  {
    id: 'tokyoghoul',
    name: 'L 東京喰種',
    settings: [1, 2, 3, 4, 5, 6],
    payout: { 1: 97.5, 2: 99.0, 3: 101.6, 4: 105.6, 5: 110.3, 6: 114.9 },
    notes: [
      'AT初当たりはCZの成功率でぶれやすいため、スランプグラフだけで判断せず、示唆と合わせて見てください。',
      'CZ（レミニセンス・大喰いの利世）は合算で数えます。内訳を別々に数えると二重になります。',
      '100G以内のCZ当選は朝一を除いた値です。分母の定義が資料で曖昧なため、目安として見てください。',
      '資料によって、機械割や一部の数値、示唆の表記が食い違うことがあります。',
    ],
    counters: [
      {
        id: 'at',
        type: 'perGame',
        label: 'AT初当たり',
        probs: { 1: 1 / 394.4, 2: 1 / 380.5, 3: 1 / 357.0, 4: 1 / 325.9, 5: 1 / 291.2, 6: 1 / 261.3 },
      },
      {
        id: 'cz',
        type: 'perGame',
        label: 'CZ（合算）',
        note: 'レミニセンス・大喰いの利世の合算',
        probs: { 1: 1 / 262.6, 2: 1 / 255.6, 3: 1 / 246.5, 4: 1 / 233.1, 5: 1 / 216.4, 6: 1 / 203.7 },
      },
      {
        id: 'episode',
        type: 'perGame',
        label: 'エピソードボーナス',
        probs: { 1: 1 / 6620.2, 2: 1 / 5879.7, 3: 1 / 5114.5, 4: 1 / 4062.5, 5: 1 / 3166.7, 6: 1 / 2639.5 },
      },
      {
        id: 'lowReplay',
        type: 'perGame',
        label: '下段リプレイ',
        probs: { 1: 1 / 1260.3, 2: 1 / 1213.6, 3: 1 / 1170.3, 4: 1 / 1129.9, 5: 1 / 1092.3, 6: 1 / 1024.0 },
      },
      {
        id: 'replayAT',
        type: 'perGame',
        label: 'リプレイからのAT直撃',
        probs: { 1: 1 / 28460.6, 2: 1 / 24453.5, 3: 1 / 18093.0, 4: 1 / 12019.5, 5: 1 / 8615.4, 6: 1 / 7036.8 },
      },
      {
        id: 'cz100',
        type: 'ratio',
        label: '100G以内のCZ当選',
        trialLabel: 'CZ・AT後100G',
        hitLabel: 'CZ当選',
        note: '朝一を除く。CZ・AT終了後の100G消化を1回として数える',
        probs: { 1: 0.1958, 2: 0.2104, 3: 0.2315, 4: 0.2637, 5: 0.3196, 6: 0.3601 },
      },
      {
        id: 'pullback',
        type: 'ratio',
        label: 'ATの引き戻し',
        trialLabel: 'AT終了',
        hitLabel: '引き戻し成功',
        probs: { 1: 0.0781, 2: 0.0781, 3: 0.0938, 4: 0.1094, 5: 0.125, 6: 0.1523 },
      },
    ],
    hints: [
      {
        group: 'CZ終了画面（エンドカード）',
        items: [
          { id: 'ec_suzuya', label: '鈴屋什造', allow: [2, 4, 6], note: '偶数設定濃厚' },
          { id: 'ec_fukuro', label: '梟', allow: [4, 5, 6] },
          { id: 'ec_arima', label: '有馬貴将', allow: [6] },
        ],
      },
      {
        group: 'AT終了画面',
        items: [
          { id: 'at_amon', label: '亜門鋼太朗＆真戸暁', allow: [1, 3, 5], note: '奇数設定示唆' },
          { id: 'at_suzuya', label: '鈴屋什造＆篠原幸紀', allow: [2, 4, 6], note: '偶数設定示唆' },
          { id: 'at_rize', label: '神代利世', allow: [2, 3, 4, 5, 6], note: '設定1否定' },
          { id: 'at_fueguchi', label: '笛口雛実＆笛口リョーコ', weak: '高設定示唆（弱）' },
          { id: 'at_uta', label: 'ウタ＆イトリ＆四方蓮示', weak: '高設定示唆（強）' },
          { id: 'at_kaneki', label: '金木研＆霧嶋董香', allow: [4, 5, 6], note: '金エフェクト' },
          { id: 'at_anteiku', label: 'あんていく全員集合', allow: [6], note: '虹エフェクト' },
        ],
      },
      {
        group: '月山招待状（通常時・50G到達ごと）',
        items: [
          { id: 'tsuki_dinner', label: '偲にはディナーでもどうだい？', allow: [2, 4, 6], note: '偶数設定示唆' },
          { id: 'tsuki_scent', label: '不思議な香りだ…', allow: [2, 3, 4, 5, 6], note: '設定1否定' },
          { id: 'tsuki_book', label: '君はなかなかの活字中毒らしいね', allow: [1, 3, 4, 5, 6], note: '設定2否定' },
          { id: 'tsuki_read', label: '本は良いよね…', allow: [1, 2, 4, 5, 6], note: '設定3否定' },
          { id: 'tsuki_sorry', label: '僕としたことがすまない', allow: [1, 2, 3, 5, 6], note: '設定4否定' },
          { id: 'tsuki_enjoy', label: '存分に楽しもうじゃないか', allow: [4, 5, 6], note: '金文字' },
          { id: 'tsuki_night', label: '特別な夜を楽しもうじゃないか', allow: [6], note: '虹文字' },
        ],
      },
      {
        group: '獲得枚数表示（AT中）',
        items: [
          { id: 'coin_456', label: '456枚', allow: [4, 5, 6] },
          { id: 'coin_666', label: '666枚', allow: [6] },
          { id: 'coin_993', label: '1000-7 OVER（993枚到達時の一部）', allow: [6] },
        ],
      },
      {
        group: 'エンディング中のレア役カード',
        items: [
          { id: 'card_white_weak', label: '白（金木研・霧嶋董香ほか）', weak: '奇数設定示唆（弱）' },
          { id: 'card_white_strong', label: '白（四方蓮示・ウタ・イトリほか）', weak: '奇数設定示唆（強）' },
          { id: 'card_blue_weak', label: '青（金木研・霧嶋董香ほか）', weak: '偶数設定示唆（弱）' },
          { id: 'card_blue_strong', label: '青（篠原幸紀・滝澤政道ほか）', weak: '偶数設定示唆（強）' },
          { id: 'card_red_weak', label: '赤（金木研・霧嶋董香ほか）', weak: '高設定示唆（弱）' },
          { id: 'card_red_strong', label: '赤（亜門鋼太朗・篠原幸紀・鈴屋什造）', weak: '高設定示唆（強）' },
        ],
      },
      {
        group: 'ナミちゃんトロフィー（他機種準拠）',
        items: [
          { id: 'nami_bronze', label: '銅', allow: [2, 3, 4, 5, 6], unverified: true },
          { id: 'nami_silver', label: '銀', allow: [3, 4, 5, 6], unverified: true },
          { id: 'nami_gold', label: '金', allow: [4, 5, 6], unverified: true },
          { id: 'nami_special', label: '特殊（喰）', allow: [5, 6], unverified: true },
          { id: 'nami_rainbow', label: '虹', allow: [6], unverified: true },
        ],
      },
    ],
  },
  {
    id: 'monkeyturn5',
    name: 'Lモンキーターン5',
    settings: [1, 2, 4, 5, 6],
    payout: { 1: 97.9, 2: 98.9, 4: 104.5, 5: 110.2, 6: 114.9 },
    notes: [
      '設定3は存在しません（設定1・2・4・5・6）。「L」設定は、数値が設定1と同じとされています。',
      '公表されている小役確率（ボート 1/89.9、弱チェリー 1/69.9、強チェリー 1/569.9、弱チャンス目 1/297.9、強チャンス目 1/448.9、レア小役合算 1/30.5）は全設定共通です。',
      '5枚役（中段リプレイ・リプレイ・ペラ／リプレイ・ペラ・ペラ／リプレイ・リプレイ・ボートなどの出目。払い出し「5」で確認）には設定差があるとされ、設定1が約1/38、設定6が約1/23です。公式値ではなく、実戦から推定された値です。通常時・AT中を合わせた総ゲーム数で数えてください（総ゲーム数は、データ表示の総回転数が使えます）。',
      '設定差があるのは、小役が成立したときの抽選（AT直撃・激走チャージ中のEXアイテム）です。成立した役の回数を試行として数えます。',
      '通常時のベースは約32G/50枚です。',
      '資料によって、銀トロフィー・金トロフィーが示す設定の表記が食い違います。ここでは、金トロフィー＝設定4以上、銀トロフィーは計算外としています。',
      'SGメダル（青・黄）とセリフは、出現率の差が小さいため、補助的な根拠として見てください。',
    ],
    counters: [
      {
        id: 'at',
        type: 'perGame',
        label: 'AT初当たり',
        probs: { 1: 1 / 299.8, 2: 1 / 295.5, 4: 1 / 258.8, 5: 1 / 235.7, 6: 1 / 222.9 },
      },
      {
        id: 'gomai',
        type: 'perGame',
        games: 'total',
        label: '5枚役',
        note: '通常時・AT中の合計。上の「総ゲーム数（AT中を含む）」を入力してください。出現率は非公式の推定値で、サンプルが少ないうちは誤差が大きく出ます',
        probs: { 1: 1 / 38.15, 2: 1 / 36.86, 4: 1 / 30.27, 5: 1 / 24.51, 6: 1 / 22.53 },
      },
      {
        id: 'atStrong',
        type: 'ratio',
        label: '強役からのAT直撃',
        trialLabel: '強チェリー・強チャンス目',
        hitLabel: 'AT直撃',
        note: '通常時に強チェリー・強チャンス目が成立した回数を、試行として数えます',
        probs: { 1: 0.004, 2: 0.012, 4: 0.02, 5: 0.039, 6: 0.063 },
      },
      {
        id: 'atWeakChance',
        type: 'ratio',
        label: '弱チャンス目からのAT直撃',
        trialLabel: '弱チャンス目',
        hitLabel: 'AT直撃',
        note: '設定1・2では直撃しません（設定4以上の目安）',
        probs: { 1: 0, 2: 0, 4: 0.008, 5: 0.02, 6: 0.031 },
      },
      {
        id: 'exBoat',
        type: 'ratio',
        label: 'EXアイテム当選（ボート・弱チェリー）',
        trialLabel: '激走チャージ中のボート・弱チェリー',
        hitLabel: 'EXアイテム当選',
        probs: { 1: 0.25, 2: 0.262, 4: 0.328, 5: 0.391, 6: 0.43 },
      },
      {
        id: 'exWeakChance',
        type: 'ratio',
        label: 'EXアイテム当選（弱チャンス目）',
        trialLabel: '激走チャージ中の弱チャンス目',
        hitLabel: 'EXアイテム当選',
        probs: { 1: 0.313, 2: 0.32, 4: 0.375, 5: 0.406, 6: 0.469 },
      },
      {
        id: 'exStrongChance',
        type: 'ratio',
        label: 'EXアイテム当選（強チャンス目）',
        trialLabel: '激走チャージ中の強チャンス目',
        hitLabel: 'EXアイテム当選',
        probs: { 1: 0.5, 2: 0.508, 4: 0.586, 5: 0.625, 6: 0.664 },
      },
      {
        id: 'quickYusyu',
        type: 'ratio',
        label: 'AT終了後の即優出',
        trialLabel: 'AT終了',
        hitLabel: '即優出突入',
        probs: { 1: 0.016, 2: 0.017, 4: 0.022, 5: 0.03, 6: 0.037 },
      },
    ],
    hints: [
      {
        group: 'AT終了画面（ケロットトロフィー）',
        items: [
          { id: 'mt_tro_bronze', label: '銅トロフィー', allow: [2, 4, 5, 6], rates: { 2: 0.05, 4: 0.034, 5: 0.034, 6: 0.035 } },
          { id: 'mt_tro_gold', label: '金トロフィー', allow: [4, 5, 6], rates: { 4: 0.044, 5: 0.036, 6: 0.039 } },
          { id: 'mt_tro_kerot', label: 'ケロット柄トロフィー', allow: [5, 6], rates: { 5: 0.021, 6: 0.016 } },
          { id: 'mt_tro_rainbow', label: '虹トロフィー', allow: [6], rates: { 6: 0.008 } },
        ],
      },
      {
        group: 'AT終了画面（SGメダル）',
        items: [
          { id: 'mt_medal_blue', label: '青メダル', weak: '偶数設定寄り（設定5は出にくい）', rates: { 1: 0.5, 2: 0.6, 4: 0.5, 5: 0.25, 6: 0.455 } },
          { id: 'mt_medal_yellow', label: '黄メダル', weak: '高設定寄り（設定5が出やすい）', rates: { 1: 0.5, 2: 0.4, 4: 0.5, 5: 0.75, 6: 0.545 } },
        ],
      },
      {
        group: '舟券',
        items: [
          { id: 'mt_ticket_silver', label: '銀', allow: [2, 4, 5, 6] },
          { id: 'mt_ticket_gold', label: '金', allow: [4, 5, 6] },
          { id: 'mt_ticket_rainbow', label: '虹', allow: [6] },
        ],
      },
      {
        group: 'AT中の獲得枚数表示',
        items: [
          { id: 'mt_coin_456', label: '456枚', allow: [4, 5, 6] },
          { id: 'mt_coin_803', label: '803枚', allow: [5, 6] },
          { id: 'mt_coin_666', label: '666枚', allow: [6] },
        ],
      },
      {
        group: '激走チャージ終了時・エンディング中のセリフ',
        items: [
          { id: 'mt_enoki_otsukare', label: '榎木（赤文字）「おつかれ」', allow: [2, 4, 6], note: '偶数設定濃厚' },
          { id: 'mt_enoki_teio', label: '榎木（赤文字）「これが艇王と呼ばれる私のレースだ！」', allow: [4, 5, 6] },
          { id: 'mt_hatano_calm', label: '波多野（白文字）「落ち着くんだ憲二…」', weak: '設定5寄り', rates: { 1: 0.5, 2: 0.4, 4: 0.4, 5: 0.7, 6: 0.4 } },
          { id: 'mt_hatano_sign', label: '波多野（白文字）「この気配は!?」', weak: '設定5以外寄り', rates: { 1: 0.5, 2: 0.6, 4: 0.6, 5: 0.3, 6: 0.6 } },
          { id: 'mt_end_ikeru', label: 'ED：波多野「いけるぜ」', weak: '設定1・5寄り', rates: { 1: 0.5, 2: 0.375, 4: 0.3, 5: 0.5, 6: 0.3 } },
          { id: 'mt_end_ikkuyo', label: 'ED：青島「いっくよー！」', weak: '設定2・4寄り（設定5は出にくい）', rates: { 1: 0.35, 2: 0.45, 4: 0.425, 5: 0.15, 6: 0.35 } },
          { id: 'mt_end_kanji', label: 'ED：波多野「いい感じだ！」', weak: '高設定寄り', rates: { 1: 0.12, 2: 0.12, 4: 0.15, 5: 0.2, 6: 0.2 } },
          { id: 'mt_end_arisa', label: 'ED：ありさ「やるじゃない」', weak: '高設定寄り（強）', rates: { 1: 0.03, 2: 0.03, 4: 0.075, 5: 0.1, 6: 0.1 } },
          { id: 'mt_end_aoshima_kita', label: 'ED：青島（赤文字）「きたきたきたぁー！」', allow: [5, 6] },
          { id: 'mt_end_sumi', label: 'ED：澄（赤文字）「おめでとう！」', allow: [6] },
        ],
      },
      {
        group: 'AT中のラウンド開始画面',
        items: [
          { id: 'mt_round_aoshima_hatano', label: '青島＆波多野（青島SG）', allow: [5, 6] },
          { id: 'mt_round_boat_kerot', label: 'ボートケロット', allow: [5, 6], unverified: true },
        ],
      },
    ],
  },
  {
    id: 'milliongod_kiseki',
    name: 'Lミリオンゴッド-神々の軌跡-',
    settings: [1, 2, 3, 4, 5, 6],
    payout: { 1: 97.2, 2: 99.1, 3: 102.1, 4: 106.9, 5: 111.7, 6: 114.6 },
    notes: [
      '公表されている小役確率は全設定共通です。目安：ハズレ 1/5.2、ガイアベル 1/37.6、押し順黄7 1/1.7、下段黄7 1/18.4、右上がり黄7 1/186.2、中段黄7 1/963.8、共通黄7 1/1524.1、上段青7 1/7.9、中段青7 1/109.2、赤7フェイク 1/936.2、赤7揃い 1/6900、GOD揃い 1/16384、SP役 1/65536。',
      '押し順15枚役（下段黄7）とコイン持ちには設定差があるとの報告があります。ただし、資料によって設定1と設定6の値が逆に載っていたり、設定2〜5の値がなかったりするため、計算には使わず、回数の記録だけにしています。コイン持ちは、設定1で約30.8G/50枚、設定6で約34G/50枚（偶数設定が良い傾向）という報告です。',
      'GG初当たりは偶数設定のほうが軽い一方、Z-ZONE昇格率は奇数設定（特に設定5）が優遇されています。',
      '青7・黄7が連続した小役履歴のGG当選率にも設定差がありますが、設定1・2しか数値が確認できていないため、計算には使っていません。',
      'GG終了画面のユニバプレートは、出現率が不明なため、出たものを確定系の示唆として使います。',
      '通常時のベースは約30.8G/50枚（設定1）。天井はGG間1480G＋α（設定変更後のみ510G・1000Gになることがあります）。',
    ],
    counters: [
      {
        id: 'gg',
        type: 'perGame',
        label: 'GG初当たり',
        probs: { 1: 1 / 533, 2: 1 / 420, 3: 1 / 496, 4: 1 / 338, 5: 1 / 455, 6: 1 / 295 },
      },
      {
        id: 'pushBell',
        type: 'perGame',
        label: '押し順15枚役（下段黄7）',
        reference: '設定差ありとの報告があるが、資料で設定1・6の値が逆（1/306と1/104）で設定2〜5も不明のため計算外',
      },
      {
        id: 'zzone',
        type: 'ratio',
        label: 'Z-ZONE昇格',
        trialLabel: 'GG初当たり',
        hitLabel: 'Z-ZONE昇格',
        note: 'ガイアステージ経由のGG初当たりは除きます。奇数設定、特に設定5が優遇されています',
        probs: { 1: 0.012, 2: 0.01, 3: 0.042, 4: 0.01, 5: 0.116, 6: 0.01 },
      },
    ],
    hints: [
      {
        group: 'GG終了画面（ユニバプレート）',
        items: [
          { id: 'mg_plate_copper', label: '銅', allow: [2, 3, 4, 5, 6] },
          { id: 'mg_plate_silver', label: '銀', allow: [3, 4, 5, 6] },
          { id: 'mg_plate_gold', label: '金', allow: [4, 5, 6] },
          { id: 'mg_plate_fireworks', label: '花火柄', allow: [5, 6] },
          { id: 'mg_plate_rainbow', label: '虹', allow: [6] },
        ],
      },
    ],
  },
  {
    id: 'valvrave1',
    name: 'L革命機ヴァルヴレイヴ（初代）',
    settings: [1, 2, 3, 4, 5, 6],
    payout: { 1: 97.3, 2: 98.3, 3: 100.8, 4: 103.2, 5: 107.9, 6: 114.9 },
    notes: [
      '小役確率の公式な設定別の値は公開されていません。設定差はないとされているため、設定推測には使っていません。',
      '目安：レア役合算 約1/29。個人によるアプリ実測（設定1）では、弱チェリー 約1/67、強チェリー 約1/295、スイカ 約1/200、チャンス目A 約1/139、チャンス目B 約1/396、共闘スイカ 約1/1400、共闘ベル・共闘リプレイ 約1/6600。サンプルが少ない役は誤差が大きく、公式値ではありません。',
      '共通ベル・通常リプレイの確率は、資料に載っていませんでした。通常時は50枚あたり約31Gです。',
      '設定差があるのは、CZ・ボーナスの初当たり、革命ボーナス当選時の革命ラッシュ（マリエ覚醒）当選率、示唆演出です。初当たりの設定差は小さいため、示唆の比重が大きくなります。',
      'CZ・ボーナス終了画面の出現率は、資料の表の列対応を確認できていない値を含みます。参考として見てください。',
      '赤枠（ドルシア軍）は、資料によって「設定1でも出る」との記載もあり、計算外（スイッチをONにしたときだけ計算）としています。',
    ],
    counters: [
      {
        id: 'cz',
        type: 'perGame',
        label: 'CZ（共闘Vチャレンジ）',
        probs: { 1: 1 / 277, 2: 1 / 275, 3: 1 / 274, 4: 1 / 269, 5: 1 / 264, 6: 1 / 258 },
      },
      {
        id: 'bonus',
        type: 'perGame',
        label: 'ボーナス（革命・決戦の合算）',
        probs: { 1: 1 / 519, 2: 1 / 516, 3: 1 / 514, 4: 1 / 507, 5: 1 / 499, 6: 1 / 490 },
      },
      {
        id: 'rush',
        type: 'ratio',
        label: '革命ボーナスからの革命ラッシュ',
        trialLabel: '革命ボーナス',
        hitLabel: '革命ラッシュ（覚醒）',
        note: '当選は最終ゲームまで告知されません。結果が分かってから数えてください',
        probs: { 1: 0.05, 2: 0.06, 3: 0.07, 4: 0.09, 5: 0.1, 6: 0.13 },
      },
    ],
    hints: [
      {
        group: 'CZ・ボーナス終了画面',
        items: [
          { id: 'v1_end_white2', label: '白枠（2人）', weak: 'デフォルト', rates: { 1: 0.79, 2: 0.77, 3: 0.75, 4: 0.75, 5: 0.75, 6: 0.74 } },
          { id: 'v1_end_white3', label: '白枠（3人）', weak: '奇数設定寄り', rates: { 1: 0.1, 2: 0.08, 3: 0.1, 4: 0.05, 5: 0.1, 6: 0.05 } },
          { id: 'v1_end_white4', label: '白枠（4人）', weak: '偶数設定寄り', rates: { 1: 0.08, 2: 0.1, 3: 0.07, 4: 0.1, 5: 0.05, 6: 0.1 } },
          { id: 'v1_end_purple_men', label: '紫枠（男性集合）', weak: '高設定示唆（弱）', rates: { 1: 0.02, 2: 0.02, 3: 0.04, 4: 0.04, 5: 0.04, 6: 0.04 } },
          { id: 'v1_end_purple_swim', label: '紫枠（水着）', weak: '高設定示唆（強）', rates: { 1: 0.01, 2: 0.01, 3: 0.02, 4: 0.02, 5: 0.02, 6: 0.03 } },
          { id: 'v1_end_red5', label: '赤枠（ドルシア軍5人）', allow: [2, 3, 4, 5, 6], unverified: true },
          { id: 'v1_end_red6', label: '赤枠（ドルシア軍6人）', allow: [4, 5, 6], unverified: true },
          { id: 'v1_end_gold', label: '金枠', allow: [6] },
        ],
      },
      {
        group: '（超）革命ラッシュ中の獲得枚数表示',
        items: [
          { id: 'v1_coin_456', label: '456枚OVER', allow: [4, 5, 6] },
          { id: 'v1_coin_555', label: '555枚OVER', allow: [5, 6] },
          { id: 'v1_coin_666', label: '666枚OVER', allow: [6] },
        ],
      },
      {
        group: 'ラウンド開始画面',
        items: [
          { id: 'v1_round_beast', label: 'ビーストハイ', allow: [4, 5, 6] },
          { id: 'v1_round_liese', label: 'リーゼロッテ', allow: [6] },
        ],
      },
    ],
  },
];
