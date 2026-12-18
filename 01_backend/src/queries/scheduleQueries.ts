import { pool } from "../db/pool";
export async function getSchedules(user_id: Number) {
  try {
    const kq = await pool.query(
      /*sql */ `
            select 
            id,
            subject, 
            room, 
            start_period,
            end_period, 
            day_of_week, 
            valid_from, 
            valid_to,
            note 
            from schedule where user_id = $1 
            order by day_of_week , start_period
            `,
      [user_id],
    );
    return kq.rows;
  } catch (error) {
    throw error;
  }
}
export async function createSchedule(
  user_id: Number,
  data: {
    subject: string;
    room: string;
    start_period: number;
    end_period: number;
    day_of_week: number;
    valid_from: Date;
    valid_to: Date;
    note?: string;
  },
) {
  try {
    const kq = await pool.query(
      // bỏ where phần xác thực để controller xử lí
      /*sql*/ `
    insert into schedule(user_id,subject,room,start_period,end_period,day_of_week,valid_from,valid_to,note) 
    values ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING*;  
    `,
      [
        user_id,
        data.subject,
        data.room,
        data.start_period,
        data.end_period,
        data.day_of_week,
        data.valid_from,
        data.valid_to,
        data.note,
      ],
    );
    return kq.rows[0];
  } catch (error) {
    throw error;
  }
}
export async function updateSchedule(
  id: number,
  user_id: Number,
  data: {
    subject: string;
    room: string;
    start_period: number;
    end_period: number;
    day_of_week: number;
    valid_from: Date;
    valid_to: Date;
    note?: string;
  },
) {
  try {
    const kq = await pool.query(
      /*sql*/ `
    update schedule set 
    subject =$3,
    room=$4,
    start_period=$5,
    end_period=$6,
    day_of_week=$7,
    valid_from=$8,
    valid_to=$9,
    note=$10
    where id = $1 and user_id = $2
    RETURNING*; 
    `,
      [
        id,
        user_id,
        data.subject,
        data.room,
        data.start_period,
        data.end_period,
        data.day_of_week,
        data.valid_from,
        data.valid_to,
        data.note,
      ],
    );
    return kq.rows[0];
  } catch (error) {
    throw error;
  }
}
export async function deleteSchedule(id: number, user_id: Number) {
  try {
    const kq = await pool.query(
      /*sql */ `
           delete from schedule where id =$1 and user_id = $2
            `,
      [id, user_id],
    );
    console.log(kq.rowCount);

    if (Number(kq.rowCount) > 0) return true;
    return false;
  } catch (error) {
    throw error;
  }
}
export async function findConflicts(
  user_id: number,
  data: {
    subject: string;
    room: string;
    start_period: number;
    end_period: number;
    day_of_week: number;
    valid_from: Date;
    valid_to: Date;
    note?: string;
  },
  excludeId: number = 0,
) {
  try {
    const kq = await pool.query(
      /*sql*/ `
        select id, subject, room, start_period, end_period, day_of_week, valid_from, valid_to, note, 'manual' as source
        from schedule
        where user_id = $1
        and id <> $2
        and start_period <= $3
        and end_period >= $4
        and valid_from <=$5
        and valid_to >=$6
        and day_of_week =$7
        union all
        -- Lịch trường (qldt) cũng tính là trùng; đổi tên cột cho giống bảng schedule, id âm để không trùng id lịch tay
        select -id, subject_name, room, start_period, end_period, weekday, start_date, end_date, null, 'qldt'
        from class_schedules
        where user_id = $1
        and start_period <= $3
        and end_period >= $4
        and start_date <= $5
        and end_date >= $6
        and weekday = $7
        `,
      [
        user_id,
        excludeId,
        data.end_period,
        data.start_period,
        data.valid_to,
        data.valid_from,
        data.day_of_week,
      ],
    );
    return kq.rows;
  } catch (err) {
    throw err;
  }
}
