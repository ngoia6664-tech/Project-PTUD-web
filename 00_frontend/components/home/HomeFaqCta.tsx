import Link from "next/link";

export default function HomeFaqCta() {
  return (
    <>
      <section className="home-sec home-faq" id="hoidap">
      <h2>Câu hỏi <mark>thường gặp</mark></h2>
      <p className="home-lead">Mọi thứ cần biết trước khi đăng nhập vào KMA Overall.</p>
      <details open>
        <summary>Có cần đăng nhập để thử tính GPA không?</summary>
        <p>Không. Bạn có thể bấm dán bảng điểm mẫu hoặc nhập môn học ngay ở phía trên; đăng nhập chỉ cần khi muốn lưu lịch sử điểm, đồng bộ tiến độ tín chỉ và đặt mục tiêu học bổng.</p>
      </details>
      <details>
        <summary>Ai có thể sử dụng KMA Overall?</summary>
        <p>Sinh viên các ngành CNTT, ATTT, ĐTVT của Học viện Kỹ thuật Mật mã sử dụng email sinh viên hoặc tài khoản Google đã đăng ký.</p>
      </details>
      <details>
        <summary>Tài liệu và tin học vụ có được kiểm duyệt không?</summary>
        <p>Mọi giáo trình, slide và đề thi cộng đồng đóng góp đều đi qua hàng đợi duyệt của quản trị viên trước khi hiển thị công khai. Tin học vụ tổng hợp trực tiếp từ thông báo chính thức của Học viện.</p>
      </details>
      </section>
      <div className="home-cta">
      <div className="home-box">
        <span className="home-tem">TỚI LƯỢT BẠN</span>
        <div>
          <h2>Kỳ tới, nắm chắc kế hoạch.</h2>
          <p>Lưu bảng điểm, xem lịch học từng ca và khám phá toàn bộ góc học tập cùng Foxy.</p>
        </div>
        <Link className="home-btn home-r" href="/login">Đăng nhập KMA Overall</Link>
      </div>
      </div>
      <footer className="home-footer">
      <span><b>KMA Overall</b> · Cổng sinh viên Học viện Kỹ thuật Mật mã</span>
      </footer>
    </>
  );
}
