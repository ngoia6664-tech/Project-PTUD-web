import type { CurriculumCourse } from "@/lib/curriculumApi";

export default function CurriculumBlockList({
  courses,
  allCourses,
}: {
  courses: CurriculumCourse[];
  allCourses: CurriculumCourse[];
}) {
  // Khởi tạo theo toàn khung để bộ lọc không làm đổi thứ tự xuất hiện của khối.
  const blocks = new Map<string, CurriculumCourse[]>();
  for (const course of allCourses) {
    blocks.set(course.blockName || "Khối kiến thức khác", []);
  }
  for (const course of courses) {
    const name = course.blockName || "Khối kiến thức khác";
    const list = blocks.get(name) ?? [];
    list.push(course);
    blocks.set(name, list);
  }
  return (
    <div className="curr-block-list">
      {Array.from(blocks).filter(([, list]) => list.length > 0).map(([name, list]) => (
        <section className="curr-block" key={name}>
          <header className="curr-block-head">
            <h2 className="curr-block-title">{name}</h2>
            <span>{list.length} môn</span>
          </header>
          <table className="curr-table">
            <caption className="curr-table-caption">Học phần thuộc {name}</caption>
            <thead>
              <tr>
                <th scope="col" className="curr-col-code">Mã HP</th>
                <th scope="col">Tên học phần</th>
                <th scope="col" className="curr-col-credits">TC</th>
                <th scope="col" className="curr-col-status">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {list.map((course) => (
                <tr key={course.id}>
                  <td data-label="Mã HP" className="curr-td-code">
                    <span className="curr-code-chip">{course.code}</span>
                  </td>
                  <td data-label="Tên học phần" className="curr-td-name">
                    <strong className="curr-course-name">{course.name}</strong>
                    {course.isElective && (
                      <span className="curr-elective-chip">Tự chọn</span>
                    )}
                  </td>
                  <td data-label="TC" className="curr-td-credits">
                    {course.credits}
                  </td>
                  <td data-label="Trạng thái" className="curr-td-status">
                    <span className={`curr-status-chip curr-status-chip--${course.completed ? "da-hoc" : "chua-hoc"}`}>
                      {course.completed ? "Hoàn thành" : "Chưa hoàn thành"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
