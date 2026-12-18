const COURSES = ['courseId','courseName','color','timestamp'];
const REVIEWS = ['reviewId','courseId','reviewerName','presenterName','score','reviewText','timestamp'];
const COLORS = ['bg-blue-100','bg-green-100','bg-yellow-100','bg-red-100','bg-indigo-100','bg-purple-100','bg-pink-100','bg-gray-100'];

function setup_() {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('SHEET_ID')) {
    const ss = SpreadsheetApp.create('學生發表互評系統');
    ss.getSheets()[0].setName('課程').appendRow(COURSES);
    ss.insertSheet('評分').appendRow(REVIEWS);
    ss.getSheets().forEach(s => s.setFrozenRows(1));
    props.setProperty('SHEET_ID', ss.getId());
    console.log('資料表：' + ss.getUrl());
  }
  if (!props.getProperty('ADMIN_PASSWORD')) {
    const password = Utilities.getUuid().slice(0, 12);
    props.setProperty('ADMIN_PASSWORD', password);
    console.log('教師密碼已設定，可從專案設定中的指令碼屬性查看。');
  }
}

function doGet() {
  const page = UrlFetchApp.fetch('https://raw.githubusercontent.com/ocean089/bot/main/PeerFeedback-gas/Index.html').getContentText();
  return HtmlService.createHtmlOutput(page).setTitle('學生發表互評系統')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function sheet_(name) {
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  if (!id) throw new Error('尚未初始化，請先執行 setup_。');
  return SpreadsheetApp.openById(id).getSheetByName(name);
}

function rows_(name, keys) {
  const sheet = sheet_(name);
  const count = sheet.getLastRow() - 1;
  if (count <= 0) return [];
  return sheet.getRange(2, 1, count, keys.length).getValues().map(row => {
    const result = {};
    keys.forEach((key, index) => {
      result[key] = row[index] instanceof Date ? row[index].toISOString() : row[index];
    });
    return result;
  });
}

function text_(value, limit, required) {
  const text = String(value == null ? '' : value).trim();
  if ((required && !text) || text.length > limit) throw new Error('輸入內容無效或過長。');
  return text;
}

function safeCell_(text) {
  return "'" + text;
}

function locked_(callback) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return callback(); }
  finally { SpreadsheetApp.flush(); lock.releaseLock(); }
}

function teacher_(password) {
  const expected = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD');
  if (!expected || password !== expected) throw new Error('教師密碼錯誤。');
}

function getCourses() {
  return rows_('課程', COURSES);
}

function course_(id) {
  if (!getCourses().some(c => c.courseId === id)) throw new Error('找不到選取的課程。');
}

function verifyTeacher(password) {
  teacher_(password);
  return true;
}

function addCourse(name, password) {
  teacher_(password);
  name = text_(name, 100, true);
  return locked_(() => {
    const courses = getCourses();
    if (courses.some(c => c.courseName === name)) throw new Error('此課程名稱已存在。');
    const id = Utilities.getUuid();
    sheet_('課程').appendRow([id, safeCell_(name), COLORS[courses.length % COLORS.length], new Date()]);
    return id;
  });
}

function submitReview(courseId, review) {
  const reviewer = text_(review.reviewerName, 80, true);
  const presenter = Number(review.presenterName);
  const score = Number(review.score);
  const comment = text_(review.reviewText, 2000, false);
  const id = text_(review.reviewId, 80, true);
  if (!Number.isInteger(presenter) || presenter < 1 || presenter > 30 ||
      !Number.isInteger(score) || score < 1 || score > 4) throw new Error('座號或分數無效。');
  return locked_(() => {
    course_(courseId);
    const rows = rows_('評分', REVIEWS);
    if (rows.some(r => r.reviewId === id)) return true;
    sheet_('評分').appendRow([id, courseId, safeCell_(reviewer), presenter + '號', score, safeCell_(comment), new Date()]);
    return true;
  });
}

function courseReviews_(courseId) {
  course_(courseId);
  return rows_('評分', REVIEWS).filter(r => r.courseId === courseId);
}

function getLeaderboard(courseId, password) {
  teacher_(password);
  const latest = new Map();
  courseReviews_(courseId).forEach(r => latest.set(JSON.stringify([r.reviewerName, r.presenterName]), r));
  const presenters = {};
  latest.forEach(r => {
    const item = presenters[r.presenterName] || {name:r.presenterName,totalScore:0,reviewCount:0};
    item.totalScore += Number(r.score);
    item.reviewCount++;
    presenters[r.presenterName] = item;
  });
  return Object.values(presenters).map(r => ({...r, averageScore:(r.totalScore/r.reviewCount).toFixed(2)}))
    .sort((a,b) => b.totalScore-a.totalScore || parseInt(a.name)-parseInt(b.name)).slice(0,20);
}

function getPersonalReviews(courseId, name, password) {
  teacher_(password);
  name = text_(name, 80, true);
  return courseReviews_(courseId).filter(r => r.reviewerName === name);
}

function exportReviews(courseId, password) {
  teacher_(password);
  return courseReviews_(courseId);
}
