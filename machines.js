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
];
