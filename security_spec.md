# Security Specification - HanaChiBi Stationery

## Data Invariants
1. A user can always read and update their own profile (except for their role).
2. Admins and Super Admins can read all user profiles.
3. Only Super Admins can manage (create/update roles/delete) other users/staff.
4. Products and Categories are publicly readable but only editable by Admins.
5. Settings are publicly readable but only editable by Admins.
6. Orders belong to a user. A user can only see and create their own orders.
7. Orders can only be updated by Admins, or by the owner if they are canceling a 'Chờ xác nhận' order.
8. Activity logs are write-only for authenticated users (append-only) and readable only by Admins.
9. Reviews are publicly readable. Users can only create reviews with their own UID.
10. Pending payments (`/pending_payments`) are unverified bank/QR transfers awaiting payment. Customers/guests can only create them with `paymentStatus == 'unpaid'` and `orderCreated == false`, and cannot self-confirm them as paid or convert them into official orders; only Admins can confirm receipt of payment and promote them into official `/orders` documents.

## The "Dirty Dozen" Payloads (Deny Test Cases)
1. **Identity Spoofing (User)**: A user tries to update their own role to 'admin'.
2. **Identity Spoofing (Order)**: A guest or different user tries to create an order with another user's `userId`.
3. **Privilege Escalation**: A normal user tries to read `activity_logs`.
4. **Data Corruption**: An admin tries to delete a product by providing a 2MB string as ID.
5. **Unauthorized Write**: A guest tries to create a category.
6. **State Skip**: A user tries to update an order status from 'Chờ xác nhận' directly to 'Hoàn thành'.
7. **Shadow Field**: A user tries to update their profile with an injected `isVerified: true` field.
8. **PII Leak**: A guest tries to list all documents in the `users` collection.
9. **Orphaned Order**: Creating an order with a non-existent `userId` (if referencing other docs).
10. **Resource Exhaustion**: Creating an activity log with a 1MB `details` string.
11. **Negative Payment**: Creating an order with a negative `total`.
12. **Future Timestamp**: Creating a log with a `timestamp` set to next year.

## Test Runner (firestore.rules.test.ts)
(Implementation of logic in rules)
