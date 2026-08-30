/**
 * 交互反馈工具 —— 替代 Vant 函数式 API（R3 的 TS 层）。
 * 映射关系：
 *   showToast            → toast / toastSuccess
 *   showLoadingToast     → showLoading
 *   closeToast           → hideLoading
 *   showDialog(确认框)    → showConfirm（取消时 reject，对齐 Vant 语义）
 */
export function toast(message: string): void {
  uni.showToast({ title: message, icon: 'none' })
}

export function toastSuccess(message: string): void {
  uni.showToast({ title: message, icon: 'success' })
}

export function showLoading(message: string): void {
  uni.showLoading({ title: message })
}

export function hideLoading(): void {
  uni.hideLoading()
}

export interface ConfirmOptions {
  title: string
  message: string
  confirmText?: string
  cancelText?: string
}

/** 确认对话框：确认 resolve，取消/关闭 reject（与 Vant showDialog 行为对齐） */
export function showConfirm(options: ConfirmOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    uni.showModal({
      title: options.title,
      content: options.message,
      confirmText: options.confirmText || '确认',
      cancelText: options.cancelText || '取消',
      success: (res) => {
        if (res.confirm) {
          resolve()
        } else {
          reject(new Error('cancelled'))
        }
      },
      fail: () => reject(new Error('cancelled')),
    })
  })
}
