import Link from "next/link";

function FaqChevron() {
  return (
    <span className="home-faq-ico" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="square" strokeLinejoin="miter">
        <path d="M6 9l6 6 6-6" />
      </svg>
    </span>
  );
}

export default function HomeFaqCta() {
  return (
    <>
      <section className="home-sec home-faq" id="hoidap">
        <h2>Câu hỏi <mark>thường gặp</mark></h2>
        <p className="home-lead">Mọi thứ cần biết trước khi đăng nhập vào KMA Overall.</p>

        <details open>
          <summary>
            <span>Có cần đăng nhập để thử tính GPA không?</span>
            <FaqChevron />
          </summary>
          <p>Không. Bạn có thể bấm dán bảng điểm mẫu hoặc nhập môn học ngay ở mục Học tập phía trên; đăng nhập chỉ cần khi muốn lưu lịch sử điểm, đồng bộ tiến độ tín chỉ và đặt mục tiêu học bổng.</p>
        </details>

        <details>
          <summary>
            <span>Ai có thể sử dụng KMA Overall?</span>
            <FaqChevron />
          </summary>
          <p>Sinh viên các ngành CNTT, ATTT, ĐTVT của Học viện Kỹ thuật Mật mã sử dụng email sinh viên hoặc tài khoản Google đã đăng ký.</p>
        </details>

        <details>
          <summary>
            <span>Tài liệu và tin học vụ có được kiểm duyệt không?</span>
            <FaqChevron />
          </summary>
          <p>Mọi giáo trình, slide và đề thi cộng đồng đóng góp đều đi qua hàng đợi duyệt của quản trị viên trước khi hiển thị công khai. Tin học vụ tổng hợp trực tiếp từ thông báo chính thức của Học viện.</p>
        </details>

        {/* TODO chủ dự án duyệt */}
        <details>
          <summary>
            <span>Dữ liệu điểm của tôi được lưu ở đâu, có an toàn không?</span>
            <FaqChevron />
          </summary>
          <p>Bảng điểm bạn nhập thử trên trang chủ chỉ tính tạm trên trình duyệt. Khi đăng nhập, dữ liệu được lưu theo tài khoản của bạn trên máy chủ của dự án (đây là bài tập lớn nên chưa áp dụng các chuẩn bảo mật khắt khe).</p>
        </details>

        <details>
          <summary>
            <span>Điểm GPA được tính theo công thức nào?</span>
            <FaqChevron />
          </summary>
          <p>Hệ thống quy đổi điểm chữ sang thang 4 (A+ = 4.0, A = 3.8, B+ = 3.5, B = 3.0, C+ = 2.4, C = 2.0, D+ = 1.5, D = 1.0, F = 0) rồi tính trung bình có trọng số theo số tín chỉ từng học phần.</p>
        </details>

        <details>
          <summary>
            <span>Tôi dùng được trên điện thoại không?</span>
            <FaqChevron />
          </summary>
          <p>Được, giao diện thích ứng điện thoại và máy tính bảng; khi đăng nhập vào bảng điều khiển còn có thanh điều hướng phía dưới tiện thao tác bằng một tay.</p>
        </details>

        {/* TODO chủ dự án duyệt */}
        <details>
          <summary>
            <span>Đấu trường có tính vào điểm học tập không?</span>
            <FaqChevron />
          </summary>
          <p>Không, Đấu trường chỉ là sân chơi giải trí cùng sinh viên trong Học viện, hoàn toàn không ảnh hưởng đến điểm học tập hay kết quả rèn luyện.</p>
        </details>

        {/* TODO chủ dự án duyệt */}
        <details>
          <summary>
            <span>Làm sao để đóng góp tài liệu?</span>
            <FaqChevron />
          </summary>
          <p>Sau khi đăng nhập, bạn vào mục Thư viện và gửi tệp giáo trình, slide hoặc đề thi kèm môn học; tài liệu sẽ hiển thị cho cộng đồng sau khi quản trị viên kiểm duyệt.</p>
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
