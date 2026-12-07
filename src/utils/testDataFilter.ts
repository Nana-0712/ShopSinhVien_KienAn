const stripVietnameseAccents = (str: string): string =>
  String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

export const isTestCustomerName = (name?: unknown): boolean => {
  const raw = String(name || '').trim();
  if (!raw) return false;
  const lower = raw.toLowerCase();
  const ascii = stripVietnameseAccents(raw);

  return (
    lower.includes('nguyễn văn test') ||
    ascii.includes('nguyen van test') ||
    ascii.includes('nguyenvantest') ||
    ascii === 'van test' ||
    lower.includes('test bank') ||
    lower.includes('mẫu thử') ||
    ascii.includes('mau thu') ||
    lower.includes('khách thử') ||
    ascii.includes('khach thu') ||
    lower.includes('người dùng thử') ||
    ascii.includes('nguoi dung thu')
  );
};

export const isTestCustomerEmail = (email?: unknown): boolean => {
  const emailLower = String(email || '').trim().toLowerCase();
  if (!emailLower) return false;
  return (
    emailLower.includes('nguyenvantest') ||
    emailLower.includes('vantest') ||
    emailLower.includes('testbank')
  );
};

export const isTestOrSampleOrder = (o: any): boolean => {
  if (!o) return true;
  if (o.isSample === true || o.isTest === true) return true;

  const idStr = String(o.id || '').trim().toLowerCase();
  const codeStr = String(o.orderCode || o.paymentCode || '').trim().toLowerCase();
  if (
    idStr.startsWith('hncb-sample-') ||
    codeStr.startsWith('hncb-sample-') ||
    codeStr.startsWith('hncb-sm') ||
    /\btest\b/i.test(codeStr) ||
    /test\s*bank\s*qr/i.test(idStr) ||
    /test\s*bank\s*qr/i.test(codeStr)
  ) {
    return true;
  }

  const cust = o.customer || {};
  const names = [
    cust.name,
    o.customerName,
    o.shippingAddress?.name,
    o.userName,
    o.buyerName,
  ];
  if (names.some(isTestCustomerName)) return true;

  const emails = [cust.email, o.email, o.userEmail, o.shippingAddress?.email];
  if (emails.some(isTestCustomerEmail)) return true;

  const custPhone = String(cust.phone || o.phone || o.shippingAddress?.phone || '').replace(/\D/g, '');
  if (custPhone === '0000000000') return true;

  const noteStr = String(cust.note || o.note || '').trim().toLowerCase();
  if (/test\s*bank/i.test(noteStr)) return true;

  return false;
};

export const isTestReturnRequest = (req: any): boolean => {
  if (!req) return true;
  if (req.isSample === true || req.isTest === true) return true;

  const names = [
    req.customerName,
    req.userName,
    req.buyerName,
    req.customer?.name,
  ];
  if (names.some(isTestCustomerName)) return true;

  const emails = [
    req.customerEmail,
    req.userEmail,
    req.email,
    req.customer?.email,
  ];
  if (emails.some(isTestCustomerEmail)) return true;

  const codeStr = String(req.orderCode || req.returnCode || '').toLowerCase();
  if (codeStr.startsWith('hncb-sample-') || codeStr.startsWith('hncb-sm') || /\btest\b/i.test(codeStr)) {
    return true;
  }

  return false;
};

export const isTestReviewRecord = (rev: any): boolean => {
  if (!rev) return true;
  if (rev.isSample === true || rev.isTest === true) return true;

  const names = [rev.userName, rev.customerName, rev.author, rev.name];
  if (names.some(isTestCustomerName)) return true;

  const emails = [rev.userEmail, rev.email];
  if (emails.some(isTestCustomerEmail)) return true;

  return false;
};

export const isTestUserRecord = (u: any): boolean => {
  if (!u) return false;
  if (u.isRootAdmin === true || u.isRoot === true) return false;
  const emailLower = String(u.email || '').trim().toLowerCase();
  if (emailLower === 'dinhthinguyetnga.11a6hd@gmail.com') return false;
  const roleLower = String(u.role || '').trim().toLowerCase();
  if (roleLower === 'admin' || roleLower === 'superadmin') return false;

  return (
    isTestCustomerName(u.name) ||
    isTestCustomerName(u.displayName) ||
    isTestCustomerEmail(emailLower)
  );
};
